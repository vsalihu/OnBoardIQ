import { Router } from "express";
import { nanoid } from "nanoid";
import { z, ZodError } from "zod";
import { applicationStatusOptions } from "../../shared/options";
import { evaluateApplication } from "../../shared/rules";
import type { ApplicationRecord, ApplicantProfile, ApplicationStatus } from "../../shared/types";
import { applicantProfileSchema } from "../../shared/validation";
import { currentAdmin, requireAdmin } from "../lib/auth";
import { analyseApplication, auditEvent, initialWorkflowStatus } from "../lib/intelligence";
import { createApplicationPdf, parseApplicationPdf } from "../lib/pdf";
import { sendApprovedApplicationEmail } from "../lib/mailer";
import { firstFile, toUploadedAsset, upload } from "../lib/uploads";
import {
  getApplication,
  getApplicationStats,
  deleteApplication,
  listApplications,
  saveApplication
} from "../lib/store";
import { roleCapabilities } from "../lib/users";

function parsePayload(value: unknown): ApplicantProfile {
  if (typeof value === "string") {
    return applicantProfileSchema.parse(JSON.parse(value));
  }

  return applicantProfileSchema.parse(value);
}

function validationResponse(error: unknown) {
  if (error instanceof ZodError) {
    return {
      message: "Validation failed",
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    };
  }

  if (error instanceof SyntaxError) {
    return {
      message: "Invalid JSON payload",
      issues: [{ path: "payload", message: error.message }]
    };
  }

  return {
    message: error instanceof Error ? error.message : "Unexpected server error"
  };
}

async function createRecord(
  profile: ApplicantProfile,
  files: ApplicationRecord["files"],
  extraAuditEvents: ApplicationRecord["auditTrail"] = []
): Promise<ApplicationRecord> {
  const decision = evaluateApplication(profile);
  const intelligence = analyseApplication(profile, files, decision);
  const now = new Date().toISOString();
  const initialStatus = initialWorkflowStatus(decision, intelligence);
  const record: ApplicationRecord = {
    ...profile,
    id: nanoid(10),
    status: initialStatus,
    eligibilityStatus: decision.status,
    score: intelligence.readinessScore,
    maxScore: decision.maxScore,
    decisionReasons: decision.reasons,
    decisionStrengths: decision.strengths,
    intelligence,
    auditTrail: [
      auditEvent(
        "submitted",
        "Application submitted",
        `${profile.source.toUpperCase()} application received.`,
        "applicant",
        now
      ),
      ...extraAuditEvents,
      auditEvent(
        "screened",
        "Automated screening completed",
        `${decision.status.toUpperCase()} with readiness score ${intelligence.readinessScore}/${decision.maxScore}.`,
        "rule-engine",
        now
      ),
      ...(files.cv || files.photo
        ? [
            auditEvent(
              "asset_uploaded",
              "Supporting assets uploaded",
              [
                files.cv ? `CV: ${files.cv.originalName}` : "",
                files.photo ? `Photo: ${files.photo.originalName}` : ""
              ]
                .filter(Boolean)
                .join(". "),
              "storage-service",
              now
            )
          ]
        : [])
    ],
    createdAt: now,
    updatedAt: now,
    files
  };

  if (record.eligibilityStatus === "approved") {
    record.notification = await sendApprovedApplicationEmail(record);
    record.auditTrail.push(
      auditEvent(
        "notification_sent",
        "Admin notification sent",
        `${record.notification.channel.toUpperCase()} notification prepared for ${record.notification.recipient}.`,
        "notification-service",
        record.notification.sentAt
      )
    );
  }

  return saveApplication(record);
}

export const applicationsRouter = Router();

applicationsRouter.post("/evaluate", async (request, response) => {
  try {
    const profile = parsePayload({ ...request.body, source: request.body.source || "online" });
    response.json({ decision: evaluateApplication(profile) });
  } catch (error) {
    response.status(400).json(validationResponse(error));
  }
});

applicationsRouter.post(
  "/",
  upload.fields([
    { name: "cv", maxCount: 1 },
    { name: "photo", maxCount: 1 }
  ]),
  async (request, response) => {
    try {
      const profile = parsePayload(request.body.payload);
      const decision = evaluateApplication(profile);
      const cv = firstFile(request.files, "cv");
      const photo = firstFile(request.files, "photo");

      if (decision.status === "approved" && (!cv || !photo)) {
        response.status(400).json({
          message: "Approved applications must include both a CV and recent photograph."
        });
        return;
      }

      const application = await createRecord(profile, {
        cv: cv ? toUploadedAsset(cv) : undefined,
        photo: photo ? toUploadedAsset(photo) : undefined
      });

      response.status(201).json({ application });
    } catch (error) {
      response.status(400).json(validationResponse(error));
    }
  }
);

applicationsRouter.post(
  "/pdf",
  upload.fields([
    { name: "applicationPdf", maxCount: 1 },
    { name: "cv", maxCount: 1 },
    { name: "photo", maxCount: 1 }
  ]),
  async (request, response) => {
    try {
      const applicationPdf = firstFile(request.files, "applicationPdf");

      if (!applicationPdf) {
        response.status(400).json({ message: "Completed application PDF is required." });
        return;
      }

      const profile = await parseApplicationPdf(applicationPdf.path);
      const decision = evaluateApplication(profile);
      const cv = firstFile(request.files, "cv");
      const photo = firstFile(request.files, "photo");

      if (decision.status === "approved" && (!cv || !photo)) {
        response.status(400).json({
          message: "Approved PDF applications must include both a CV and recent photograph."
        });
        return;
      }

      const application = await createRecord(profile, {
        sourcePdf: toUploadedAsset(applicationPdf),
        cv: cv ? toUploadedAsset(cv) : undefined,
        photo: photo ? toUploadedAsset(photo) : undefined
      }, [
        auditEvent(
          "pdf_extracted",
          "PDF fields extracted",
          `Structured fields extracted from ${applicationPdf.originalname}.`,
          "pdf-service"
        )
      ]);

      response.status(201).json({ application });
    } catch (error) {
      response.status(400).json(validationResponse(error));
    }
  }
);

applicationsRouter.get("/pdf/template/download", async (_request, response, next) => {
  try {
    const pdf = await createApplicationPdf();
    response.setHeader("Content-Type", "application/pdf");
    response.setHeader(
      "Content-Disposition",
      "attachment; filename=\"onboardiq-contractor-application.pdf\""
    );
    response.send(Buffer.from(pdf));
  } catch (error) {
    next(error);
  }
});

applicationsRouter.get("/", requireAdmin, async (_request, response, next) => {
  try {
    const [applications, stats] = await Promise.all([listApplications(), getApplicationStats()]);
    const user = currentAdmin(response);
    response.json({ applications, stats, user, capabilities: roleCapabilities(user) });
  } catch (error) {
    next(error);
  }
});

applicationsRouter.get("/:id", requireAdmin, async (request, response, next) => {
  try {
    const application = await getApplication(request.params.id);

    if (!application) {
      response.status(404).json({ message: "Application not found" });
      return;
    }

    response.json({ application });
  } catch (error) {
    next(error);
  }
});

const statusUpdateSchema = z.object({
  status: z.enum(
    applicationStatusOptions.map((item) => item.value) as [ApplicationStatus, ...ApplicationStatus[]]
  ),
  note: z.string().trim().max(500).default("")
});

applicationsRouter.patch("/:id/status", requireAdmin, async (request, response, next) => {
  try {
    const user = currentAdmin(response);
    const capabilities = roleCapabilities(user);
    const application = await getApplication(request.params.id);

    if (!application) {
      response.status(404).json({ message: "Application not found" });
      return;
    }

    const payload = statusUpdateSchema.parse(request.body);
    const previousStatus = application.status;
    let nextStatus = payload.status;
    let eventType: "status_changed" | "approval_requested" = "status_changed";
    let title = "Workflow status changed";
    let detail = `${previousStatus} changed to ${payload.status}${
      payload.note ? `. Note: ${payload.note}` : "."
    }`;

    if (user.role === "employee") {
      if (payload.status === "shortlisted" || payload.status === "needs_review") {
        detail = `${previousStatus} changed to ${payload.status} by employee${
          payload.note ? `. Note: ${payload.note}` : "."
        }`;
      } else if (payload.status === "invited_to_interview") {
        nextStatus = "interview_requested";
        eventType = "approval_requested";
        title = "Manager interview approval requested";
        detail = `${user.name} requested manager approval to move this applicant to interview${
          payload.note ? `. Note: ${payload.note}` : "."
        }`;
      } else {
        response.status(403).json({
          message:
            "Employees can shortlist applicants or request manager approval for interview. This status requires a manager."
        });
        return;
      }
    }

    if (payload.status === "invited_to_interview" && !capabilities.canApproveInterview) {
      response.status(403).json({ message: "Only a manager can approve interview invitations." });
      return;
    }

    if (payload.status === "onboarding_complete" && !capabilities.canCompleteOnboarding) {
      response.status(403).json({ message: "Only a manager can complete onboarding." });
      return;
    }

    if (payload.status === "rejected" && !capabilities.canReject) {
      response.status(403).json({ message: "Only a manager can reject an application." });
      return;
    }

    const now = new Date().toISOString();
    const updated: ApplicationRecord = {
      ...application,
      status: nextStatus,
      updatedAt: now,
      auditTrail: [
        ...application.auditTrail,
        auditEvent(
          eventType,
          title,
          detail,
          `${user.role}:${user.email}`,
          now
        )
      ]
    };

    await saveApplication(updated);
    response.json({ application: updated, capabilities });
  } catch (error) {
    if (error instanceof ZodError) {
      response.status(400).json(validationResponse(error));
      return;
    }

    next(error);
  }
});

applicationsRouter.delete("/:id", requireAdmin, async (request, response, next) => {
  try {
    const user = currentAdmin(response);

    if (!roleCapabilities(user).canDelete) {
      response.status(403).json({ message: "Only a manager can delete applications." });
      return;
    }

    const deleted = await deleteApplication(request.params.id);

    if (!deleted) {
      response.status(404).json({ message: "Application not found" });
      return;
    }

    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
