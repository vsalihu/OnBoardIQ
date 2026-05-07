import type {
  continentOptions,
  educationOptions,
  experienceOptions,
  genderOptions
} from "./options";

export type Gender = (typeof genderOptions)[number];
export type EducationLevel = (typeof educationOptions)[number]["value"];
export type ExperienceBand = (typeof experienceOptions)[number]["value"];
export type Continent = (typeof continentOptions)[number];
export type SubmissionSource = "online" | "pdf";
export type GateDecisionStatus = "approved" | "rejected";
export type ApplicationStatus =
  | "auto_approved"
  | "needs_review"
  | "rejected"
  | "shortlisted"
  | "interview_requested"
  | "invited_to_interview"
  | "onboarding_complete";
export type NotificationChannel = "smtp" | "preview";
export type AdminRole = "manager" | "employee";
export type RiskSeverity = "low" | "medium" | "high";
export type SignalTone = "positive" | "warning" | "neutral";
export type AuditEventType =
  | "submitted"
  | "screened"
  | "asset_uploaded"
  | "notification_sent"
  | "status_changed"
  | "approval_requested"
  | "deleted"
  | "pdf_extracted";

export interface ApplicantProfile {
  surname: string;
  firstName: string;
  email: string;
  gender: Gender;
  educationLevel: EducationLevel;
  dob: string;
  experienceBand: ExperienceBand;
  continent: Continent;
  countries: string[];
  unlistedCountries: string;
  languages: string[];
  extraContext: string;
  source: SubmissionSource;
}

export interface UploadedAsset {
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
  url: string;
}

export interface ApplicationFiles {
  cv?: UploadedAsset;
  photo?: UploadedAsset;
  sourcePdf?: UploadedAsset;
}

export interface DecisionResult {
  status: GateDecisionStatus;
  score: number;
  maxScore: number;
  reasons: string[];
  strengths: string[];
  nextStep: string;
}

export interface IntelligenceSignal {
  label: string;
  description: string;
  score: number;
  tone: SignalTone;
}

export interface IntelligenceRisk {
  label: string;
  detail: string;
  severity: RiskSeverity;
}

export interface IntelligenceResult {
  readinessScore: number;
  recommendation: "strong_match" | "review_recommended" | "not_eligible";
  summary: string;
  matchedKeywords: string[];
  signals: IntelligenceSignal[];
  risks: IntelligenceRisk[];
  cvEvidence: Array<{
    label: string;
    value: string;
  }>;
}

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  title: string;
  detail: string;
  actor: string;
  createdAt: string;
}

export interface NotificationRecord {
  sentAt: string;
  recipient: string;
  channel: NotificationChannel;
  previewPath?: string;
  messageId?: string;
}

export interface ApplicationRecord extends ApplicantProfile {
  id: string;
  status: ApplicationStatus;
  eligibilityStatus: GateDecisionStatus;
  score: number;
  maxScore: number;
  decisionReasons: string[];
  decisionStrengths: string[];
  intelligence: IntelligenceResult;
  auditTrail: AuditEvent[];
  createdAt: string;
  updatedAt: string;
  files: ApplicationFiles;
  notification?: NotificationRecord;
}

export interface ApplicationListResponse {
  applications: ApplicationRecord[];
}

export interface ApplicationStats {
  total: number;
  autoApproved: number;
  needsReview: number;
  shortlisted: number;
  interviewRequested: number;
  invitedToInterview: number;
  onboardingComplete: number;
  rejected: number;
  averageScore: number;
  averageReadiness: number;
  sourceBreakdown: Record<SubmissionSource, number>;
  statusBreakdown: Record<ApplicationStatus, number>;
  educationBreakdown: Record<string, number>;
  experienceBreakdown: Record<string, number>;
  topCountries: Array<{ label: string; value: number }>;
  riskCount: number;
}

export interface AdminUser {
  id?: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions?: Partial<RoleCapabilities>;
}

export interface RoleCapabilities {
  canRead: boolean;
  canApproveApplication: boolean;
  canRequestInterview: boolean;
  canApproveInterview: boolean;
  canCompleteOnboarding: boolean;
  canReject: boolean;
  canDelete: boolean;
  canManageUsers: boolean;
}

export interface AuthResponse {
  token: string;
  user: AdminUser;
  capabilities: RoleCapabilities;
}

export interface AdminUserListResponse {
  users: AdminUser[];
}
