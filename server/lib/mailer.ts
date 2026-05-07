import nodemailer from "nodemailer";
import { nanoid } from "nanoid";
import type { ApplicationRecord, NotificationRecord } from "../../shared/types";
import { getEducationLabel, getExperienceLabel, getStatusLabel } from "../../shared/rules";
import { writeOutboxMessage } from "./store";

function applicationSummary(application: ApplicationRecord) {
  return [
    `Applicant: ${application.firstName} ${application.surname}`,
    `Email: ${application.email}`,
    `Workflow status: ${getStatusLabel(application.status)}`,
    `Eligibility: ${application.eligibilityStatus.toUpperCase()}`,
    `Readiness score: ${application.intelligence.readinessScore}/${application.maxScore}`,
    `Education: ${getEducationLabel(application.educationLevel)}`,
    `Experience: ${getExperienceLabel(application.experienceBand)}`,
    `Countries: ${application.countries.length > 0 ? application.countries.join(", ") : "Not listed"}`,
    `Languages: ${application.languages.join(", ")}`,
    `CV: ${application.files.cv?.originalName ?? "Not uploaded"}`,
    `Photo: ${application.files.photo?.originalName ?? "Not uploaded"}`,
    "",
    "Decision strengths:",
    ...application.decisionStrengths.map((strength) => `- ${strength}`),
    "",
    "Screening intelligence:",
    application.intelligence.summary,
    ...application.intelligence.signals.map(
      (signal) => `- ${signal.label}: ${signal.description} (${signal.score} pts)`
    ),
    "",
    "Risk flags:",
    ...(application.intelligence.risks.length > 0
      ? application.intelligence.risks.map((item) => `- ${item.severity.toUpperCase()}: ${item.label}`)
      : ["- None"]),
    "",
    "Additional context:",
    application.extraContext || "None supplied"
  ].join("\n");
}

export async function sendApprovedApplicationEmail(
  application: ApplicationRecord
): Promise<NotificationRecord> {
  const recipient = process.env.ADMIN_EMAIL || "admin@example.com";
  const from = process.env.EMAIL_FROM || "OnboardIQ <no-reply@onboardiq.local>";
  const subject = `Approved onboarding applicant: ${application.firstName} ${application.surname}`;
  const text = applicationSummary(application);

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const result = await transporter.sendMail({ from, to: recipient, subject, text });

    return {
      sentAt: new Date().toISOString(),
      recipient,
      channel: "smtp",
      messageId: result.messageId
    };
  }

  const messageId = nanoid(12);
  const preview = [
    `From: ${from}`,
    `To: ${recipient}`,
    `Subject: ${subject}`,
    `X-OnboardIQ-Preview-Message-Id: ${messageId}`,
    "",
    text
  ].join("\n");
  const previewPath = await writeOutboxMessage(`${application.id}-${messageId}`, preview);

  return {
    sentAt: new Date().toISOString(),
    recipient,
    channel: "preview",
    previewPath,
    messageId
  };
}
