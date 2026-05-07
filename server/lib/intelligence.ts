import { nanoid } from "nanoid";
import { educationOptions, experienceOptions } from "../../shared/options";
import { getEducationLabel, getExperienceLabel } from "../../shared/rules";
import type {
  ApplicantProfile,
  ApplicationFiles,
  ApplicationStatus,
  AuditEvent,
  DecisionResult,
  IntelligenceResult,
  IntelligenceRisk,
  IntelligenceSignal
} from "../../shared/types";

const domainKeywords = [
  "cloud",
  "aws",
  "azure",
  "gcp",
  "serverless",
  "kubernetes",
  "docker",
  "api",
  "microservice",
  "distributed",
  "database",
  "security",
  "compliance",
  "migration",
  "devops",
  "terraform",
  "ci/cd",
  "vendor",
  "contractor",
  "onboarding"
];

const educationRank = new Map(educationOptions.map((item) => [item.value, item.rank]));
const experiencePoints = new Map(experienceOptions.map((item) => [item.value, item.score]));

function scoreSignal(
  label: string,
  description: string,
  score: number,
  tone: IntelligenceSignal["tone"] = score > 0 ? "positive" : "neutral"
): IntelligenceSignal {
  return { label, description, score, tone };
}

function risk(label: string, detail: string, severity: IntelligenceRisk["severity"]): IntelligenceRisk {
  return { label, detail, severity };
}

function fileSizeLabel(size?: number) {
  if (!size) {
    return "Not supplied";
  }

  if (size > 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

export function analyseApplication(
  profile: ApplicantProfile,
  files: ApplicationFiles,
  decision: DecisionResult
): IntelligenceResult {
  const searchableText = [
    profile.extraContext,
    profile.unlistedCountries,
    profile.countries.join(" "),
    profile.languages.join(" "),
    files.cv?.originalName || ""
  ]
    .join(" ")
    .toLowerCase();
  const matchedKeywords = domainKeywords.filter((keyword) => searchableText.includes(keyword));
  const rank = educationRank.get(profile.educationLevel) || 0;
  const expScore = experiencePoints.get(profile.experienceBand) || 0;
  const signals: IntelligenceSignal[] = [
    scoreSignal(
      "Education signal",
      `${getEducationLabel(profile.educationLevel)} contributes ${(rank * 7).toString()} readiness points.`,
      Math.min(rank * 7, 30)
    ),
    scoreSignal(
      "Experience signal",
      `${getExperienceLabel(profile.experienceBand)} contributes ${expScore.toString()} readiness points.`,
      expScore
    ),
    scoreSignal(
      "International coverage",
      `${profile.countries.length.toString()} listed countr${
        profile.countries.length === 1 ? "y" : "ies"
      } supplied.`,
      Math.min(profile.countries.length * 4, 16),
      profile.countries.length > 0 ? "positive" : "warning"
    ),
    scoreSignal(
      "Language capability",
      `${profile.languages.length.toString()} language${
        profile.languages.length === 1 ? "" : "s"
      } supplied.`,
      Math.min(profile.languages.length * 4, 16),
      profile.languages.length > 1 ? "positive" : "neutral"
    ),
    scoreSignal(
      "Domain relevance",
      matchedKeywords.length > 0
        ? `Matched ${matchedKeywords.length.toString()} operational keyword${
            matchedKeywords.length === 1 ? "" : "s"
          }.`
        : "No clear cloud/vendor keywords found in the submitted context.",
      Math.min(matchedKeywords.length * 3, 18),
      matchedKeywords.length > 0 ? "positive" : "warning"
    )
  ];

  if (files.cv) {
    signals.push(
      scoreSignal("CV evidence", `${files.cv.originalName} received as ${files.cv.mimeType}.`, 8)
    );
  }

  if (files.photo) {
    signals.push(scoreSignal("Identity asset", "Recent photograph supplied.", 4));
  }

  const risks: IntelligenceRisk[] = [];

  if (decision.status === "rejected") {
    risks.push(risk("Eligibility threshold", decision.reasons.join(" "), "high"));
  }

  if (!files.cv && decision.status === "approved") {
    risks.push(risk("Missing CV", "The applicant passed screening but has not supplied a CV.", "high"));
  }

  if (profile.countries.length === 0 && profile.unlistedCountries.length === 0) {
    risks.push(
      risk("No country evidence", "Country experience is empty, reducing operational confidence.", "medium")
    );
  }

  if (matchedKeywords.length === 0 && decision.status === "approved") {
    risks.push(
      risk(
        "Weak domain evidence",
        "The form does not mention cloud, API, vendor, migration or similar delivery terms.",
        "medium"
      )
    );
  }

  if (profile.extraContext.length < 30) {
    risks.push(
      risk("Short supporting answer", "The additional context field is brief and may need manual review.", "low")
    );
  }

  const positiveScore = signals.reduce((sum, signal) => sum + signal.score, 0);
  const riskPenalty = risks.reduce((sum, item) => {
    if (item.severity === "high") return sum + 22;
    if (item.severity === "medium") return sum + 10;
    return sum + 4;
  }, 0);
  const readinessScore = Math.max(0, Math.min(100, positiveScore - riskPenalty));
  const recommendation =
    decision.status === "rejected"
      ? "not_eligible"
      : readinessScore >= 72 && risks.filter((item) => item.severity === "high").length === 0
        ? "strong_match"
        : "review_recommended";

  return {
    readinessScore,
    recommendation,
    summary:
      recommendation === "strong_match"
        ? "Strong fit for onboarding based on eligibility, international coverage and supplied evidence."
        : recommendation === "review_recommended"
          ? "Meets the hard threshold but has signals that should be reviewed by an administrator."
          : "Does not meet the hard eligibility threshold for this role.",
    matchedKeywords,
    signals,
    risks,
    cvEvidence: [
      { label: "CV", value: files.cv?.originalName || "Not supplied" },
      { label: "CV size", value: fileSizeLabel(files.cv?.size) },
      { label: "Photo", value: files.photo?.originalName || "Not supplied" },
      { label: "Source", value: profile.source.toUpperCase() }
    ]
  };
}

export function initialWorkflowStatus(
  decision: DecisionResult,
  intelligence: IntelligenceResult
): ApplicationStatus {
  if (decision.status === "rejected") {
    return "rejected";
  }

  return intelligence.recommendation === "strong_match" ? "auto_approved" : "needs_review";
}

export function auditEvent(
  type: AuditEvent["type"],
  title: string,
  detail: string,
  actor = "system",
  createdAt = new Date().toISOString()
): AuditEvent {
  return {
    id: nanoid(8),
    type,
    title,
    detail,
    actor,
    createdAt
  };
}
