import { promises as fs } from "node:fs";
import path from "node:path";
import { applicationStatusOptions } from "../../shared/options";
import type {
  ApplicationRecord,
  ApplicationStats,
  ApplicationStatus,
  SubmissionSource
} from "../../shared/types";
import { applicationsFile, dataDir, outboxDir, uploadDir } from "./paths";
import { applicationsCollection, mongoEnabled } from "./mongo";

interface PersistedData {
  applications: ApplicationRecord[];
}

const initialData: PersistedData = {
  applications: []
};

async function ensureRuntimeDirectories() {
  await Promise.all([
    fs.mkdir(dataDir, { recursive: true }),
    fs.mkdir(uploadDir, { recursive: true }),
    fs.mkdir(outboxDir, { recursive: true })
  ]);
}

async function readData(): Promise<PersistedData> {
  await ensureRuntimeDirectories();

  try {
    const raw = await fs.readFile(applicationsFile, "utf8");
    const data = JSON.parse(raw) as PersistedData;
    return {
      applications: data.applications.map(normalizeApplication)
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      await writeData(initialData);
      return initialData;
    }

    throw error;
  }
}

function normalizeApplication(application: ApplicationRecord): ApplicationRecord {
  const rawStatus = (application as unknown as { status: string }).status;
  const status = rawStatus === "approved" ? "auto_approved" : rawStatus;
  const normalizedStatus = applicationStatusOptions.some((item) => item.value === status)
    ? (status as ApplicationStatus)
    : "needs_review";

  return {
    ...application,
    status: normalizedStatus,
    eligibilityStatus:
      application.eligibilityStatus ||
      (normalizedStatus === "rejected" ? "rejected" : "approved"),
    intelligence:
      application.intelligence ||
      {
        readinessScore: application.score,
        recommendation: normalizedStatus === "rejected" ? "not_eligible" : "review_recommended",
        summary: "Legacy application imported before intelligence analysis was added.",
        matchedKeywords: [],
        signals: [],
        risks: [],
        cvEvidence: []
      },
    auditTrail:
      application.auditTrail ||
      [
        {
          id: "legacy",
          type: "submitted",
          title: "Legacy application",
          detail: "Application existed before audit timeline support was added.",
          actor: "system",
          createdAt: application.createdAt
        }
      ]
  };
}

async function writeData(data: PersistedData) {
  await ensureRuntimeDirectories();
  const tempFile = `${applicationsFile}.${process.pid}.tmp`;
  await fs.writeFile(tempFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await fs.rename(tempFile, applicationsFile);
}

export async function listApplications(): Promise<ApplicationRecord[]> {
  if (mongoEnabled()) {
    const collection = await applicationsCollection();
    const applications = await collection.find({}, { projection: { _id: 0 } }).toArray();
    return applications.map(normalizeApplication).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const data = await readData();
  return [...data.applications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getApplication(id: string): Promise<ApplicationRecord | undefined> {
  if (mongoEnabled()) {
    const collection = await applicationsCollection();
    const application = await collection.findOne({ id }, { projection: { _id: 0 } });
    return application ? normalizeApplication(application) : undefined;
  }

  const data = await readData();
  return data.applications.find((application) => application.id === id);
}

export async function saveApplication(application: ApplicationRecord): Promise<ApplicationRecord> {
  if (mongoEnabled()) {
    const collection = await applicationsCollection();
    await collection.updateOne(
      { id: application.id },
      { $set: application },
      { upsert: true }
    );
    return application;
  }

  const data = await readData();
  const index = data.applications.findIndex((item) => item.id === application.id);

  if (index >= 0) {
    data.applications[index] = application;
  } else {
    data.applications.push(application);
  }

  await writeData(data);
  return application;
}

export async function deleteApplication(id: string): Promise<boolean> {
  if (mongoEnabled()) {
    const collection = await applicationsCollection();
    const result = await collection.deleteOne({ id });
    return result.deletedCount === 1;
  }

  const data = await readData();
  const before = data.applications.length;
  data.applications = data.applications.filter((application) => application.id !== id);

  if (data.applications.length === before) {
    return false;
  }

  await writeData(data);
  return true;
}

export async function getApplicationStats(): Promise<ApplicationStats> {
  const applications = await listApplications();
  const total = applications.length;
  const autoApproved = applications.filter(
    (application) => application.status === "auto_approved"
  ).length;
  const needsReview = applications.filter(
    (application) => application.status === "needs_review"
  ).length;
  const shortlisted = applications.filter(
    (application) => application.status === "shortlisted"
  ).length;
  const interviewRequested = applications.filter(
    (application) => application.status === "interview_requested"
  ).length;
  const invitedToInterview = applications.filter(
    (application) => application.status === "invited_to_interview"
  ).length;
  const onboardingComplete = applications.filter(
    (application) => application.status === "onboarding_complete"
  ).length;
  const rejected = applications.filter((application) => application.status === "rejected").length;
  const averageScore =
    total === 0
      ? 0
      : Math.round(
          applications.reduce((sum, application) => sum + application.score, 0) / total
        );
  const averageReadiness =
    total === 0
      ? 0
      : Math.round(
          applications.reduce(
            (sum, application) => sum + application.intelligence.readinessScore,
            0
          ) / total
        );
  const sourceBreakdown = countBy<SubmissionSource>(applications.map((item) => item.source), [
    "online",
    "pdf"
  ]);
  const statusBreakdown = countBy<ApplicationStatus>(
    applications.map((item) => item.status),
    applicationStatusOptions.map((item) => item.value)
  );
  const educationBreakdown = countLoose(applications.map((item) => item.educationLevel));
  const experienceBreakdown = countLoose(applications.map((item) => item.experienceBand));
  const countryBreakdown = countLoose(applications.flatMap((item) => item.countries));
  const topCountries = Object.entries(countryBreakdown)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const riskCount = applications.reduce(
    (sum, application) => sum + application.intelligence.risks.length,
    0
  );

  return {
    total,
    autoApproved,
    needsReview,
    shortlisted,
    interviewRequested,
    invitedToInterview,
    onboardingComplete,
    rejected,
    averageScore,
    averageReadiness,
    sourceBreakdown,
    statusBreakdown,
    educationBreakdown,
    experienceBreakdown,
    topCountries,
    riskCount
  };
}

function countBy<T extends string>(values: T[], keys: readonly T[]): Record<T, number> {
  const result = Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>;
  values.forEach((value) => {
    result[value] = (result[value] || 0) + 1;
  });
  return result;
}

function countLoose(values: string[]): Record<string, number> {
  return values.reduce<Record<string, number>>((result, value) => {
    result[value] = (result[value] || 0) + 1;
    return result;
  }, {});
}

export async function writeOutboxMessage(id: string, content: string): Promise<string> {
  await ensureRuntimeDirectories();
  const filePath = path.join(outboxDir, `${id}.eml`);
  await fs.writeFile(filePath, content, "utf8");
  return filePath;
}
