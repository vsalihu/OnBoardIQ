import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileCheck2,
  FileText,
  Globe2,
  GraduationCap,
  KeyRound,
  Layers3,
  Loader2,
  LockKeyhole,
  Mail,
  PieChart,
  RefreshCw,
  Search,
  SlidersHorizontal,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  UserRound,
  XCircle
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  applicationStatusOptions,
  continentOptions,
  countryOptionsByContinent,
  educationOptions,
  experienceOptions,
  genderOptions,
  languageOptions
} from "../shared/options";
import { getEducationLabel, getExperienceLabel, getStatusLabel } from "../shared/rules";
import type {
  AdminUser,
  ApplicantProfile,
  ApplicationRecord,
  ApplicationStats,
  ApplicationStatus,
  AdminRole,
  DecisionResult,
  EducationLevel,
  ExperienceBand,
  Gender,
  RoleCapabilities
} from "../shared/types";
import {
  createAdminUser,
  deleteApplication,
  evaluateProfile,
  listAdminUsers,
  listApplications,
  loginAdmin,
  pdfTemplateUrl,
  submitOnlineApplication,
  submitPdfApplication,
  updateAdminUser,
  updateApplicationStatus
} from "./lib/api";
import { applicantName, formatDate, qualificationSummary, statusSummary } from "./lib/format";

type View = "apply" | "pdf" | "admin" | "architecture";

const emptyProfile: ApplicantProfile = {
  surname: "",
  firstName: "",
  email: "",
  gender: "Prefer not to say",
  educationLevel: "bachelors",
  dob: "",
  experienceBand: "5_plus",
  continent: "Europe",
  countries: [],
  unlistedCountries: "",
  languages: ["English"],
  extraContext: "",
  source: "online"
};

const stepLabels = ["Identity", "Eligibility", "Experience", "Assets", "Decision"];

const iconForView = {
  apply: UserRound,
  pdf: FileText,
  admin: BarChart3,
  architecture: Layers3
};

const emptyStats: ApplicationStats = {
  total: 0,
  autoApproved: 0,
  needsReview: 0,
  shortlisted: 0,
  interviewRequested: 0,
  invitedToInterview: 0,
  onboardingComplete: 0,
  rejected: 0,
  averageScore: 0,
  averageReadiness: 0,
  sourceBreakdown: { online: 0, pdf: 0 },
  statusBreakdown: {
    auto_approved: 0,
    needs_review: 0,
    shortlisted: 0,
    interview_requested: 0,
    invited_to_interview: 0,
    onboarding_complete: 0,
    rejected: 0
  },
  educationBreakdown: {},
  experienceBreakdown: {},
  topCountries: [],
  riskCount: 0
};

const emptyCapabilities: RoleCapabilities = {
  canRead: true,
  canApproveApplication: false,
  canRequestInterview: false,
  canApproveInterview: false,
  canCompleteOnboarding: false,
  canReject: false,
  canDelete: false,
  canManageUsers: false
};

const permissionFields: Array<{ key: keyof RoleCapabilities; label: string }> = [
  { key: "canRead", label: "Read applications" },
  { key: "canApproveApplication", label: "Approve / shortlist" },
  { key: "canRequestInterview", label: "Request interview" },
  { key: "canApproveInterview", label: "Approve interview" },
  { key: "canCompleteOnboarding", label: "Complete onboarding" },
  { key: "canReject", label: "Reject applications" },
  { key: "canDelete", label: "Delete applications" },
  { key: "canManageUsers", label: "Manage users" }
];

function defaultCapabilitiesForRole(role: AdminRole): RoleCapabilities {
  return {
    canRead: true,
    canApproveApplication: true,
    canRequestInterview: true,
    canApproveInterview: role === "manager",
    canCompleteOnboarding: role === "manager",
    canReject: role === "manager",
    canDelete: role === "manager",
    canManageUsers: role === "manager"
  };
}

function effectiveCapabilities(user: AdminUser): RoleCapabilities {
  return {
    ...defaultCapabilitiesForRole(user.role),
    ...(user.permissions || {})
  };
}

function cx(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type TestApplicantTier =
  | "elite"
  | "strong"
  | "borderline"
  | "low_education"
  | "low_experience"
  | "weak";

const testApplicantTiers: TestApplicantTier[] = [
  "elite",
  "strong",
  "borderline",
  "low_education",
  "low_experience",
  "weak"
];

const firstNames = [
  "Amara",
  "Noah",
  "Priya",
  "Victor",
  "Maya",
  "Omar",
  "Elena",
  "Kai",
  "Zara",
  "Lucas"
];

const surnames = [
  "Morgan",
  "Patel",
  "Chen",
  "Sailhu",
  "Okafor",
  "Reed",
  "Silva",
  "Khan",
  "Hughes",
  "Nakamura"
];

const domainContextByTier: Record<TestApplicantTier, string[]> = {
  elite: [
    "Led cloud migration programmes across AWS and Azure, built API governance, managed vendor onboarding and delivered Kubernetes platform rollouts.",
    "Senior distributed systems contractor with cloud, security, compliance, Terraform, CI/CD and multi-region database experience."
  ],
  strong: [
    "Delivered API integrations, vendor onboarding and cloud support for distributed business systems.",
    "Experienced in database migration, DevOps collaboration and secure contractor delivery."
  ],
  borderline: [
    "Worked with small supplier systems and supported application delivery teams.",
    "Some contractor onboarding experience with basic cloud exposure."
  ],
  low_education: [
    "Strong practical experience but does not meet the current formal education threshold.",
    "Hands-on vendor support and operations background."
  ],
  low_experience: [
    "Recent graduate with cloud coursework and junior API support experience.",
    "Limited commercial delivery experience but high interest in distributed systems."
  ],
  weak: [
    "Limited relevant details supplied.",
    "No direct contractor onboarding or cloud delivery evidence provided."
  ]
};

function pick<T>(values: readonly T[]): T {
  return values[Math.floor(Math.random() * values.length)];
}

function sample<T>(values: readonly T[], count: number): T[] {
  const copy = [...values];
  const result: T[] = [];

  while (copy.length > 0 && result.length < count) {
    const index = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(index, 1)[0]);
  }

  return result;
}

function randomDateOfBirth(tier: TestApplicantTier) {
  const startYear = tier === "low_experience" ? 1999 : tier === "elite" ? 1978 : 1986;
  const year = startYear + Math.floor(Math.random() * 10);
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
  const day = String(1 + Math.floor(Math.random() * 27)).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createTestCvFile(profile: ApplicantProfile, tier: TestApplicantTier) {
  const content = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    `Candidate: ${profile.firstName} ${profile.surname}`,
    `Tier: ${tier}`,
    `Experience: ${profile.experienceBand}`,
    `Context: ${profile.extraContext}`,
    "%%EOF"
  ].join("\n");

  return new File([content], `${profile.firstName}-${profile.surname}-test-cv.pdf`, {
    type: "application/pdf"
  });
}

function createTestPhotoFile(profile: ApplicantProfile) {
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return new File([bytes], `${profile.firstName}-${profile.surname}-photo.png`, {
    type: "image/png"
  });
}

function generateTestApplicant(): {
  profile: ApplicantProfile;
  cv: File;
  photo: File;
  tier: TestApplicantTier;
} {
  const tier = pick(testApplicantTiers);
  const firstName = pick(firstNames);
  const surname = pick(surnames);
  const continent = pick(continentOptions.filter((option) => option !== "Continue Application"));
  const countriesAvailable = countryOptionsByContinent[continent] || [];
  const countries =
    tier === "weak"
      ? []
      : sample(countriesAvailable, tier === "elite" ? 4 : tier === "strong" ? 3 : 1);
  const languages =
    tier === "elite"
      ? sample(languageOptions, 4)
      : tier === "strong"
        ? sample(languageOptions, 3)
        : tier === "weak"
          ? ["English"]
          : sample(languageOptions, 2);
  const educationLevel =
    tier === "elite"
      ? pick(["phd", "masters"] as const)
      : tier === "strong"
        ? pick(["masters", "bachelors"] as const)
        : tier === "borderline"
          ? "college"
          : tier === "low_education" || tier === "weak"
            ? pick(["high_school", "none"] as const)
            : "bachelors";
  const experienceBand =
    tier === "elite"
      ? "10_plus"
      : tier === "strong" || tier === "borderline" || tier === "low_education"
        ? pick(["5_plus", "10_plus"] as const)
        : "less_than_5";
  const profile: ApplicantProfile = {
    surname,
    firstName,
    email: `${firstName}.${surname}.${Math.floor(Math.random() * 900 + 100)}@example.com`.toLowerCase(),
    gender: pick(genderOptions),
    educationLevel,
    dob: randomDateOfBirth(tier),
    experienceBand,
    continent,
    countries,
    unlistedCountries: tier === "elite" ? "Switzerland, Sweden, Denmark" : "",
    languages,
    extraContext: pick(domainContextByTier[tier]),
    source: "online"
  };

  return {
    profile,
    cv: createTestCvFile(profile, tier),
    photo: createTestPhotoFile(profile),
    tier
  };
}

function testTierLabel(tier: TestApplicantTier) {
  return {
    elite: "Elite generated applicant",
    strong: "Strong generated applicant",
    borderline: "Borderline generated applicant",
    low_education: "Low education generated applicant",
    low_experience: "Low experience generated applicant",
    weak: "Weak generated applicant"
  }[tier];
}

function App() {
  const [view, setView] = useState<View>("apply");
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => setBooting(false), 1100);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <>
      <AnimatePresence>{booting && <BootScreen />}</AnimatePresence>
      <div className={cx("app-shell", booting && "app-shell-loading")}>
        <aside className="sidebar">
          <div className="brand-lockup">
            <div className="brand-mark">
              <ShieldCheck size={24} />
            </div>
            <div>
              <strong>OnboardIQ</strong>
              <span>Contractor intake cloud prototype</span>
            </div>
          </div>

          <nav className="nav-list" aria-label="Primary">
            {[
              { id: "apply" as const, label: "Applicant Workflow" },
              { id: "pdf" as const, label: "PDF Intake" },
              { id: "admin" as const, label: "Admin Console" },
              { id: "architecture" as const, label: "Architecture" }
            ].map((item) => {
              const Icon = iconForView[item.id];
              return (
                <button
                  key={item.id}
                  className={cx("nav-item", view === item.id && "active")}
                  onClick={() => setView(item.id)}
                  type="button"
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="system-card">
            <Cloud size={18} />
            <span>API, storage, PDF extraction and notification services run independently behind the UI.</span>
          </div>
        </aside>

        <main className="workspace">
          <AnimatePresence mode="wait">
            {view === "apply" && <ApplicantWorkflow key="apply" />}
            {view === "pdf" && <PdfIntake key="pdf" />}
            {view === "admin" && <AdminConsole key="admin" />}
            {view === "architecture" && <ArchitectureView key="architecture" />}
          </AnimatePresence>
        </main>
      </div>
    </>
  );
}

function BootScreen() {
  return (
    <motion.div
      className="boot-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.34, ease: "easeOut" }}
    >
      <motion.div
        className="boot-card"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: "easeOut" }}
      >
        <div className="boot-mark">
          <ShieldCheck size={34} />
        </div>
        <div className="boot-copy">
          <strong>OnboardIQ</strong>
          <span>Securing workflow, database and intelligence services</span>
        </div>
        <div className="boot-steps">
          <span>API</span>
          <span>MongoDB</span>
          <span>Rules</span>
          <span>Admin</span>
        </div>
        <div className="boot-progress" aria-hidden="true">
          <i />
        </div>
      </motion.div>
    </motion.div>
  );
}

function PageFrame({
  title,
  eyebrow,
  children,
  actions
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <motion.section
      className="page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
    >
      <header className="page-header">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
        </div>
        {actions}
      </header>
      {children}
    </motion.section>
  );
}

function LoadingVeil({ active, label }: { active: boolean; label: string }) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="loading-veil"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="loading-card">
            <Loader2 className="spin-icon" size={24} />
            <strong>{label}</strong>
            <span>Encrypting session and syncing the latest records</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-row" key={index}>
          <i />
          <div>
            <b />
            <span />
          </div>
          <small />
        </div>
      ))}
    </>
  );
}

function ApplicantWorkflow() {
  const [profile, setProfile] = useState<ApplicantProfile>(emptyProfile);
  const [step, setStep] = useState(0);
  const [decision, setDecision] = useState<DecisionResult | null>(null);
  const [submitted, setSubmitted] = useState<ApplicationRecord | null>(null);
  const [cv, setCv] = useState<File | undefined>();
  const [photo, setPhoto] = useState<File | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [generatedTestLabel, setGeneratedTestLabel] = useState("");

  const countryOptions = countryOptionsByContinent[profile.continent] || [];
  const identityReady =
    profile.surname.trim().length > 1 &&
    profile.firstName.trim().length > 1 &&
    /\S+@\S+\.\S+/.test(profile.email);
  const eligibilityReady = Boolean(profile.dob && profile.educationLevel && profile.experienceBand);
  const experienceReady = profile.languages.length > 0;
  const assetsReady = Boolean(cv && photo);
  const educationPass = !["high_school", "none"].includes(profile.educationLevel);
  const experiencePass = profile.experienceBand !== "less_than_5";
  const completionScore = Math.round(
    ([
      identityReady,
      eligibilityReady,
      experienceReady,
      profile.countries.length > 0 || profile.unlistedCountries.length > 0,
      profile.extraContext.trim().length > 0,
      assetsReady
    ].filter(Boolean).length /
      6) *
      100
  );

  function updateProfile<T extends keyof ApplicantProfile>(key: T, value: ApplicantProfile[T]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function toggleCountry(country: string) {
    setProfile((current) => ({
      ...current,
      countries: current.countries.includes(country)
        ? current.countries.filter((item) => item !== country)
        : [...current.countries, country]
    }));
  }

  function toggleLanguage(language: string) {
    setProfile((current) => ({
      ...current,
      languages: current.languages.includes(language)
        ? current.languages.filter((item) => item !== language)
        : [...current.languages, language]
    }));
  }

  async function evaluateAndRoute() {
    setBusy(true);
    setError("");

    try {
      const checkedProfile = { ...profile, source: "online" as const };
      const result = await evaluateProfile(checkedProfile);
      setDecision(result);

      if (result.status === "approved") {
        setStep(3);
      } else {
        const saved = await submitOnlineApplication(checkedProfile);
        setSubmitted(saved);
        setStep(4);
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to evaluate application.");
    } finally {
      setBusy(false);
    }
  }

  async function submitAssets(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (!cv || !photo) {
        throw new Error("Please upload both a CV and recent photograph.");
      }

      const saved = await submitOnlineApplication({ ...profile, source: "online" }, cv, photo);
      setSubmitted(saved);
      setStep(4);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to submit application.");
    } finally {
      setBusy(false);
    }
  }

  function resetWorkflow() {
    setProfile(emptyProfile);
    setStep(0);
    setDecision(null);
    setSubmitted(null);
    setCv(undefined);
    setPhoto(undefined);
    setError("");
    setGeneratedTestLabel("");
  }

  function applyRandomTestApplicant() {
    const generated = generateTestApplicant();
    setProfile(generated.profile);
    setCv(generated.cv);
    setPhoto(generated.photo);
    setStep(0);
    setDecision(null);
    setSubmitted(null);
    setError("");
    setGeneratedTestLabel(testTierLabel(generated.tier));
  }

  return (
    <PageFrame
      eyebrow="Applicant portal"
      title="Contractor onboarding workflow"
      actions={
        <div className="header-actions">
          <button className="button secondary premium-action" type="button" onClick={applyRandomTestApplicant}>
            <Sparkles size={16} />
            Generate test applicant
          </button>
          <button className="button secondary" type="button" onClick={resetWorkflow}>
            Clear
          </button>
        </div>
      }
    >
      <div className="workflow-layout">
        <section className="workflow-panel">
          {generatedTestLabel && <TestApplicantBanner label={generatedTestLabel} />}
          <StepRail current={step} />

          <AnimatePresence mode="wait">
            {step === 0 && (
              <MotionPanel key="identity">
                <PanelTitle icon={UserRound} title="Applicant identity" />
                <div className="form-grid two">
                  <TextField
                    label="Surname / Family name"
                    value={profile.surname}
                    onChange={(value) => updateProfile("surname", value)}
                  />
                  <TextField
                    label="First name"
                    value={profile.firstName}
                    onChange={(value) => updateProfile("firstName", value)}
                  />
                  <TextField
                    label="Email address"
                    type="email"
                    value={profile.email}
                    onChange={(value) => updateProfile("email", value)}
                  />
                  <SelectField
                    label="Gender"
                    value={profile.gender}
                    options={genderOptions}
                    onChange={(value) => updateProfile("gender", value as Gender)}
                  />
                </div>
                <ApplicantMicroInsights
                  completionScore={completionScore}
                  educationPass={educationPass}
                  experiencePass={experiencePass}
                  assetsReady={assetsReady}
                />
                <StepActions
                  nextDisabled={!identityReady}
                  onNext={() => setStep(1)}
                  nextLabel="Continue"
                />
              </MotionPanel>
            )}

            {step === 1 && (
              <MotionPanel key="eligibility">
                <PanelTitle icon={GraduationCap} title="Eligibility filter" />
                <div className="form-grid two">
                  <SelectField
                    label="Highest level of education"
                    value={profile.educationLevel}
                    options={educationOptions.map((item) => ({
                      value: item.value,
                      label: item.label
                    }))}
                    onChange={(value) => updateProfile("educationLevel", value as EducationLevel)}
                  />
                  <TextField
                    label="Date of birth"
                    type="date"
                    value={profile.dob}
                    onChange={(value) => updateProfile("dob", value)}
                  />
                  <SelectField
                    label="Years of experience"
                    value={profile.experienceBand}
                    options={experienceOptions.map((item) => ({
                      value: item.value,
                      label: item.label
                    }))}
                    onChange={(value) => updateProfile("experienceBand", value as ExperienceBand)}
                  />
                </div>
                <RulePreview profile={profile} />
                <EligibilityCoach
                  educationPass={educationPass}
                  experiencePass={experiencePass}
                  educationLabel={getEducationLabel(profile.educationLevel)}
                  experienceLabel={getExperienceLabel(profile.experienceBand)}
                />
                <StepActions
                  onBack={() => setStep(0)}
                  nextDisabled={!eligibilityReady}
                  onNext={() => setStep(2)}
                  nextLabel="Continue"
                />
              </MotionPanel>
            )}

            {step === 2 && (
              <MotionPanel key="experience">
                <PanelTitle icon={Globe2} title="International experience" />
                <div className="form-grid two">
                  <SelectField
                    label="Primary region"
                    value={profile.continent}
                    options={continentOptions}
                    onChange={(value) =>
                      setProfile((current) => ({
                        ...current,
                        continent: value as ApplicantProfile["continent"],
                        countries: []
                      }))
                    }
                  />
                  <TextField
                    label="Relevant countries not listed"
                    value={profile.unlistedCountries}
                    onChange={(value) => updateProfile("unlistedCountries", value)}
                  />
                </div>

                <ChoiceGroup
                  label="Countries worked in"
                  values={countryOptions}
                  selected={profile.countries}
                  onToggle={toggleCountry}
                  emptyLabel="No listed countries for this route."
                />
                <ChoiceGroup
                  label="Languages spoken"
                  values={languageOptions}
                  selected={profile.languages}
                  onToggle={toggleLanguage}
                />
                <TextArea
                  label="Anything else relevant"
                  value={profile.extraContext}
                  onChange={(value) => updateProfile("extraContext", value)}
                />
                {error && <InlineError message={error} />}
                <StepActions
                  onBack={() => setStep(1)}
                  nextDisabled={!experienceReady || busy}
                  onNext={evaluateAndRoute}
                  nextLabel={busy ? "Evaluating" : "Evaluate"}
                />
              </MotionPanel>
            )}

            {step === 3 && (
              <MotionPanel key="assets">
                <PanelTitle icon={UploadCloud} title="Required assets" />
                <DecisionStrip decision={decision} />
                {generatedTestLabel && (
                  <div className="test-asset-note">
                    <Sparkles size={16} />
                    <span>Generated CV and photo are already attached for this test applicant.</span>
                  </div>
                )}
                <form className="asset-form" onSubmit={submitAssets}>
                  <FileDrop
                    label="Upload CV"
                    hint="PDF, DOC or DOCX"
                    accept=".pdf,.doc,.docx"
                    file={cv}
                    onFile={setCv}
                  />
                  <FileDrop
                    label="Upload recent photograph"
                    hint="JPG, PNG or WEBP"
                    accept="image/png,image/jpeg,image/webp"
                    file={photo}
                    onFile={setPhoto}
                  />
                  {error && <InlineError message={error} />}
                  <StepActions
                    onBack={() => setStep(2)}
                    nextDisabled={!assetsReady || busy}
                    nextLabel={busy ? "Submitting" : "Submit application"}
                    submit
                  />
                </form>
              </MotionPanel>
            )}

            {step === 4 && (
              <MotionPanel key="decision">
                <DecisionOutcome
                  application={submitted}
                  decision={decision}
                  onReset={resetWorkflow}
                />
              </MotionPanel>
            )}
          </AnimatePresence>
        </section>

        <aside className="summary-panel">
          <h2>Live application summary</h2>
          <ApplicantReadinessMeter
            completionScore={completionScore}
            educationPass={educationPass}
            experiencePass={experiencePass}
            countries={profile.countries.length}
            languages={profile.languages.length}
          />
          <SummaryRow label="Applicant" value={`${profile.firstName || "First"} ${profile.surname || "Surname"}`} />
          <SummaryRow label="Education" value={getEducationLabel(profile.educationLevel)} />
          <SummaryRow label="Experience" value={getExperienceLabel(profile.experienceBand)} />
          <SummaryRow
            label="Regions"
            value={profile.countries.length > 0 ? profile.countries.join(", ") : profile.continent}
          />
          <SummaryRow label="Languages" value={profile.languages.join(", ") || "Not supplied"} />
          <div className="rule-stack">
            <span>Automatic screening logic</span>
            <strong>College+ education and 5+ years experience continue to asset collection.</strong>
          </div>
        </aside>
      </div>
    </PageFrame>
  );
}

function StepRail({ current }: { current: number }) {
  return (
    <div className="step-rail" aria-label="Application progress">
      {stepLabels.map((label, index) => (
        <div key={label} className={cx("step-dot", index <= current && "complete")}>
          <span>{index + 1}</span>
          <strong>{label}</strong>
        </div>
      ))}
    </div>
  );
}

function TestApplicantBanner({ label }: { label: string }) {
  return (
    <motion.div
      className="test-applicant-banner"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Sparkles size={17} />
      <div>
        <strong>{label}</strong>
        <span>Randomised data, CV and photo have been loaded for fast testing.</span>
      </div>
    </motion.div>
  );
}

function ApplicantMicroInsights({
  completionScore,
  educationPass,
  experiencePass,
  assetsReady
}: {
  completionScore: number;
  educationPass: boolean;
  experiencePass: boolean;
  assetsReady: boolean;
}) {
  return (
    <div className="micro-insights">
      <div>
        <strong>{completionScore}%</strong>
        <span>Profile completion</span>
      </div>
      <div className={educationPass ? "positive" : "negative"}>
        {educationPass ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        <span>Education</span>
      </div>
      <div className={experiencePass ? "positive" : "negative"}>
        {experiencePass ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        <span>Experience</span>
      </div>
      <div className={assetsReady ? "positive" : ""}>
        <UploadCloud size={16} />
        <span>{assetsReady ? "Assets ready" : "Assets pending"}</span>
      </div>
    </div>
  );
}

function EligibilityCoach({
  educationPass,
  experiencePass,
  educationLabel,
  experienceLabel
}: {
  educationPass: boolean;
  experiencePass: boolean;
  educationLabel: string;
  experienceLabel: string;
}) {
  const approved = educationPass && experiencePass;

  return (
    <div className={cx("eligibility-coach", approved ? "approved" : "blocked")}>
      {approved ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      <div>
        <strong>{approved ? "Likely to continue" : "Likely to close"}</strong>
        <span>
          Education is {educationLabel}; experience is {experienceLabel}. The hard gate requires
          College+ education and 5+ years experience.
        </span>
      </div>
    </div>
  );
}

function ApplicantReadinessMeter({
  completionScore,
  educationPass,
  experiencePass,
  countries,
  languages
}: {
  completionScore: number;
  educationPass: boolean;
  experiencePass: boolean;
  countries: number;
  languages: number;
}) {
  const gateScore = (educationPass ? 35 : 0) + (experiencePass ? 35 : 0);
  const signalScore = Math.min(20, countries * 5 + languages * 3);
  const readiness = Math.min(100, gateScore + signalScore + Math.round(completionScore / 10));

  return (
    <div className="readiness-meter">
      <div className="readiness-header">
        <span>Screening forecast</span>
        <strong>{readiness}/100</strong>
      </div>
      <div className="readiness-track">
        <i style={{ width: `${readiness}%` }} />
      </div>
      <div className="readiness-checks">
        <span className={educationPass ? "pass" : "fail"}>Education</span>
        <span className={experiencePass ? "pass" : "fail"}>Experience</span>
        <span>{countries} countries</span>
        <span>{languages} languages</span>
      </div>
    </div>
  );
}

function MotionPanel({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      className="motion-panel"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function PanelTitle({ icon: Icon, title }: { icon: typeof UserRound; title: string }) {
  return (
    <div className="panel-title">
      <span>
        <Icon size={20} />
      </span>
      <h2>{title}</h2>
    </div>
  );
}

function StepActions({
  onBack,
  onNext,
  nextDisabled,
  nextLabel,
  submit = false
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextDisabled?: boolean;
  nextLabel: string;
  submit?: boolean;
}) {
  return (
    <div className="step-actions">
      {onBack ? (
        <button className="button secondary" type="button" onClick={onBack}>
          <ArrowLeft size={16} />
          Back
        </button>
      ) : (
        <span />
      )}
      <motion.button
        whileTap={{ scale: 0.98 }}
        className="button primary"
        type={submit ? "submit" : "button"}
        onClick={submit ? undefined : onNext}
        disabled={nextDisabled}
      >
        {nextLabel}
        <ArrowRight size={16} />
      </motion.button>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  disabled = false
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field full">
      <span>{label}</span>
      <textarea value={value} rows={4} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: readonly string[] | Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => {
          const value = typeof option === "string" ? option : option.value;
          const label = typeof option === "string" ? option : option.label;
          return (
            <option key={value} value={value}>
              {label}
            </option>
          );
        })}
      </select>
    </label>
  );
}

function ChoiceGroup({
  label,
  values,
  selected,
  onToggle,
  emptyLabel = "No values available."
}: {
  label: string;
  values: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
  emptyLabel?: string;
}) {
  return (
    <div className="choice-group">
      <span>{label}</span>
      {values.length === 0 ? (
        <p>{emptyLabel}</p>
      ) : (
        <div className="choice-list">
          {values.map((value) => (
            <button
              key={value}
              type="button"
              className={cx("choice-pill", selected.includes(value) && "selected")}
              onClick={() => onToggle(value)}
            >
              {selected.includes(value) && <CheckCircle2 size={14} />}
              {value}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RulePreview({ profile }: { profile: ApplicantProfile }) {
  const educationPass = !["high_school", "none"].includes(profile.educationLevel);
  const experiencePass = profile.experienceBand !== "less_than_5";

  return (
    <div className="rule-preview">
      <div className={cx("rule-item", educationPass ? "pass" : "fail")}>
        {educationPass ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
        <span>Education threshold</span>
      </div>
      <div className={cx("rule-item", experiencePass ? "pass" : "fail")}>
        {experiencePass ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
        <span>Experience threshold</span>
      </div>
    </div>
  );
}

function FileDrop({
  label,
  hint,
  accept,
  file,
  onFile
}: {
  label: string;
  hint: string;
  accept: string;
  file?: File;
  onFile: (file?: File) => void;
}) {
  return (
    <label className={cx("file-drop", file && "has-file")}>
      <input
        type="file"
        accept={accept}
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      <UploadCloud size={24} />
      <strong>{label}</strong>
      <span>{file ? file.name : hint}</span>
    </label>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="inline-error">
      <AlertCircle size={16} />
      <span>{message}</span>
    </div>
  );
}

function DecisionStrip({ decision }: { decision: DecisionResult | null }) {
  if (!decision) {
    return null;
  }

  return (
    <div className={cx("decision-strip", decision.status)}>
      {decision.status === "approved" ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
      <div>
        <strong>{decision.status === "approved" ? "Approved for onboarding" : "Application closed"}</strong>
        <span>Score {decision.score}/{decision.maxScore}. {decision.nextStep}</span>
      </div>
    </div>
  );
}

function DecisionOutcome({
  application,
  decision,
  onReset
}: {
  application: ApplicationRecord | null;
  decision: DecisionResult | null;
  onReset: () => void;
}) {
  const status = application?.eligibilityStatus || decision?.status;
  const approved = status === "approved";

  return (
    <div className="decision-outcome">
      <div className={cx("outcome-icon", approved ? "approved" : "rejected")}>
        {approved ? <Sparkles size={28} /> : <XCircle size={28} />}
      </div>
      <h2>{approved ? "Onboarding finished" : "Application closed"}</h2>
      <p>
        {approved
          ? "Your application is being processed. The admin team has been notified with a structured summary."
          : "Thank you for your interest. Based on the current requirements this application cannot continue."}
      </p>
      {application && (
        <div className="receipt">
          <SummaryRow label="Reference" value={application.id} />
          <SummaryRow label="Score" value={`${application.score}/${application.maxScore}`} />
          {application.notification && (
            <SummaryRow
              label="Notification"
              value={`${application.notification.channel.toUpperCase()} - ${application.notification.recipient}`}
            />
          )}
          <SummaryRow label="Workflow" value={statusSummary(application)} />
        </div>
      )}
      <button className="button primary" type="button" onClick={onReset}>
        Start new application
        <ArrowRight size={16} />
      </button>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function PdfIntake() {
  const [applicationPdf, setApplicationPdf] = useState<File | undefined>();
  const [cv, setCv] = useState<File | undefined>();
  const [photo, setPhoto] = useState<File | undefined>();
  const [result, setResult] = useState<ApplicationRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submitPdf(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (!applicationPdf) {
        throw new Error("Upload the completed application PDF first.");
      }

      const saved = await submitPdfApplication(applicationPdf, cv, photo);
      setResult(saved);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to process PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame
      eyebrow="Alternative intake"
      title="Editable PDF upload and extraction"
      actions={
        <a className="button secondary" href={pdfTemplateUrl()}>
          <Download size={16} />
          Download PDF template
        </a>
      }
    >
      <div className="split-layout">
        <form className="workflow-panel pdf-panel" onSubmit={submitPdf}>
          <PanelTitle icon={FileCheck2} title="Completed PDF intake" />
          <p className="panel-copy">
            The generated PDF uses structured form fields, so the API can extract the same
            onboarding data without OCR or manual re-keying.
          </p>
          <FileDrop
            label="Upload completed application PDF"
            hint="Fillable PDF generated by this system"
            accept="application/pdf,.pdf"
            file={applicationPdf}
            onFile={setApplicationPdf}
          />
          <div className="form-grid two">
            <FileDrop
              label="Attach CV"
              hint="Required if approved"
              accept=".pdf,.doc,.docx"
              file={cv}
              onFile={setCv}
            />
            <FileDrop
              label="Attach recent photograph"
              hint="Required if approved"
              accept="image/png,image/jpeg,image/webp"
              file={photo}
              onFile={setPhoto}
            />
          </div>
          {error && <InlineError message={error} />}
          <button className="button primary wide" disabled={busy} type="submit">
            {busy && <Loader2 className="spin-icon" size={16} />}
            {busy ? "Extracting" : "Extract and process"}
            <ArrowRight size={16} />
          </button>
        </form>

        <section className="summary-panel">
          <h2>Extraction result</h2>
          {result ? (
            <>
              <DecisionStrip
                decision={{
                  status: result.eligibilityStatus,
                  score: result.score,
                  maxScore: result.maxScore,
                  reasons: result.decisionReasons,
                  strengths: result.decisionStrengths,
                  nextStep:
                    result.eligibilityStatus === "approved"
                      ? "Administrator notified."
                      : "Application closed."
                }}
              />
              <SummaryRow label="Applicant" value={applicantName(result)} />
              <SummaryRow label="Education" value={getEducationLabel(result.educationLevel)} />
              <SummaryRow label="Experience" value={getExperienceLabel(result.experienceBand)} />
              <SummaryRow label="Source" value={result.source.toUpperCase()} />
            </>
          ) : (
            <div className="empty-state">
              <FileText size={32} />
              <span>Upload a completed PDF to see extracted fields and rule outcomes.</span>
            </div>
          )}
        </section>
      </div>
    </PageFrame>
  );
}

function AdminConsole() {
  const [token, setToken] = useState(() => localStorage.getItem("onboardiq-admin-token") || "");
  const [user, setUser] = useState<AdminUser | null>(() => {
    const raw = localStorage.getItem("onboardiq-admin-user");
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  });
  const [capabilities, setCapabilities] = useState<RoleCapabilities>(() => {
    const raw = localStorage.getItem("onboardiq-admin-capabilities");
    return raw ? (JSON.parse(raw) as RoleCapabilities) : emptyCapabilities;
  });
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<ApplicationStats>(emptyStats);
  const [selectedId, setSelectedId] = useState<string>("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | ApplicationStatus>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh(nextToken = token) {
    if (!nextToken) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const payload = await listApplications(nextToken);
      setApplications(payload.applications);
      setStats(payload.stats);
      if (payload.user) {
        setUser(payload.user);
        localStorage.setItem("onboardiq-admin-user", JSON.stringify(payload.user));
      }
      if (payload.capabilities) {
        setCapabilities(payload.capabilities);
        localStorage.setItem(
          "onboardiq-admin-capabilities",
          JSON.stringify(payload.capabilities)
        );
        if (payload.capabilities.canManageUsers) {
          setAdminUsers(await listAdminUsers(nextToken));
        }
      }
      setSelectedId((current) => current || payload.applications[0]?.id || "");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to load applications.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) {
      refresh(token);
    }
  }, [token]);

  async function handleLogin(email: string, password: string) {
    setBusy(true);
    setError("");

    try {
      const auth = await loginAdmin(email, password);
      localStorage.setItem("onboardiq-admin-token", auth.token);
      localStorage.setItem("onboardiq-admin-user", JSON.stringify(auth.user));
      localStorage.setItem("onboardiq-admin-capabilities", JSON.stringify(auth.capabilities));
      setToken(auth.token);
      setUser(auth.user);
      setCapabilities(auth.capabilities);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to log in.");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("onboardiq-admin-token");
    localStorage.removeItem("onboardiq-admin-user");
    localStorage.removeItem("onboardiq-admin-capabilities");
    setToken("");
    setUser(null);
    setCapabilities(emptyCapabilities);
    setApplications([]);
    setAdminUsers([]);
    setStats(emptyStats);
    setSelectedId("");
  }

  async function changeStatus(id: string, status: ApplicationStatus, note: string) {
    setBusy(true);
    setError("");

    try {
      const updated = await updateApplicationStatus(token, id, status, note);
      setApplications((current) =>
        current.map((application) => (application.id === updated.id ? updated : application))
      );
      setSelectedId(updated.id);
      await refresh(token);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to update status.");
    } finally {
      setBusy(false);
    }
  }

  async function removeApplication(id: string) {
    if (!window.confirm("Delete this application permanently?")) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await deleteApplication(token, id);
      setApplications((current) => current.filter((application) => application.id !== id));
      setSelectedId("");
      await refresh(token);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to delete application.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshUsers() {
    if (!token || !capabilities.canManageUsers) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      setAdminUsers(await listAdminUsers(token));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to load users.");
    } finally {
      setBusy(false);
    }
  }

  async function createUser(input: {
    name: string;
    email: string;
    password: string;
    role: AdminRole;
    permissions: Partial<RoleCapabilities>;
  }) {
    setBusy(true);
    setError("");

    try {
      const created = await createAdminUser(token, input);
      setAdminUsers((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to create user.");
    } finally {
      setBusy(false);
    }
  }

  async function updateUser(
    id: string,
    input: {
      name?: string;
      password?: string;
      role?: AdminRole;
      permissions?: Partial<RoleCapabilities>;
    }
  ) {
    setBusy(true);
    setError("");

    try {
      const updated = await updateAdminUser(token, id, input);
      setAdminUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      if (user?.id === updated.id) {
        setUser(updated);
        const nextCapabilities = effectiveCapabilities(updated);
        setCapabilities(nextCapabilities);
        localStorage.setItem("onboardiq-admin-user", JSON.stringify(updated));
        localStorage.setItem("onboardiq-admin-capabilities", JSON.stringify(nextCapabilities));
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to update user.");
    } finally {
      setBusy(false);
    }
  }

  const filteredApplications = useMemo(() => {
    const term = query.trim().toLowerCase();
    return applications.filter((application) => {
      const matchesFilter = filter === "all" || application.status === filter;
      const matchesQuery =
        term.length === 0 ||
        applicantName(application).toLowerCase().includes(term) ||
        application.email.toLowerCase().includes(term) ||
        application.id.toLowerCase().includes(term);
      return matchesFilter && matchesQuery;
    });
  }, [applications, filter, query]);

  const selectedApplication =
    applications.find((application) => application.id === selectedId) || filteredApplications[0];

  if (!token || !user) {
    return <AdminLogin busy={busy} error={error} onLogin={handleLogin} />;
  }

  return (
    <PageFrame
      eyebrow="Operations"
      title="Admin screening console"
      actions={
        <div className="header-actions">
          <span className="admin-chip">
            <LockKeyhole size={14} />
            {user.role}: {user.email}
          </span>
          <button className="button secondary" type="button" onClick={() => refresh()} disabled={busy}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button className="button secondary" type="button" onClick={logout}>
            Logout
          </button>
        </div>
      }
    >
      <LoadingVeil active={busy && applications.length > 0} label="Syncing admin workspace" />
      <div className="stat-grid advanced">
        <StatCard icon={Database} label="Total entries" value={stats.total.toString()} />
        <StatCard
          icon={UserCheck}
          label="Auto approved"
          value={stats.autoApproved.toString()}
          tone="success"
        />
        <StatCard icon={ShieldAlert} label="Needs review" value={stats.needsReview.toString()} tone="warning" />
        <StatCard icon={XCircle} label="Rejected" value={stats.rejected.toString()} tone="danger" />
        <StatCard icon={BrainCircuit} label="Avg readiness" value={`${stats.averageReadiness}/100`} />
        <StatCard icon={Activity} label="Risk flags" value={stats.riskCount.toString()} tone="warning" />
      </div>

      {error && <InlineError message={error} />}

      <AnalyticsPanel stats={stats} />

      {capabilities.canManageUsers && (
        <UserManagement
          users={adminUsers}
          busy={busy}
          onRefresh={refreshUsers}
          onCreate={createUser}
          onUpdate={updateUser}
        />
      )}

      <div className="admin-layout">
        <section className="table-panel">
          <div className="table-toolbar">
            <label className="search-box">
              <Search size={16} />
              <input
                placeholder="Search applicants"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="filter-select">
              <SlidersHorizontal size={16} />
              <span>Status</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value as "all" | ApplicationStatus)}
              >
                <option value="all">All statuses</option>
                {applicationStatusOptions.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="application-list">
            {busy && applications.length === 0 ? (
              <SkeletonRows count={5} />
            ) : filteredApplications.length === 0 ? (
              <div className="empty-state compact">
                <Database size={26} />
                <span>No applications match the current view.</span>
              </div>
            ) : (
              filteredApplications.map((application) => (
                <button
                  key={application.id}
                  className={cx("application-row", selectedApplication?.id === application.id && "active")}
                  type="button"
                  onClick={() => setSelectedId(application.id)}
                >
                  <span className={cx("status-dot", application.status)} />
                  <div>
                    <strong>{applicantName(application)}</strong>
                    <span>
                      {statusSummary(application)} - {qualificationSummary(application)}
                    </span>
                  </div>
                  <small>{application.intelligence.readinessScore}/100</small>
                </button>
              ))
            )}
          </div>
        </section>

        <ApplicationDetail
          application={selectedApplication}
          busy={busy}
          user={user}
          capabilities={capabilities}
          onStatusChange={changeStatus}
          onDelete={removeApplication}
        />
      </div>
    </PageFrame>
  );
}

function AdminLogin({
  busy,
  error,
  onLogin
}: {
  busy: boolean;
  error: string;
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("manager@onboardiq.local");
  const [password, setPassword] = useState("manager123");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await onLogin(email, password);
  }

  return (
    <PageFrame eyebrow="Secure operations" title="Admin authentication">
      <LoadingVeil active={busy} label="Verifying secure session" />
      <div className="login-layout">
        <form className="login-panel" onSubmit={submit}>
          <PanelTitle icon={KeyRound} title="Reviewer sign in" />
          <p className="panel-copy">
            The dashboard is protected by an API token so applicant records and uploaded evidence
            are not exposed through the public portal.
          </p>
          <TextField label="Admin email" type="email" value={email} onChange={setEmail} />
          <TextField label="Password" type="password" value={password} onChange={setPassword} />
          {error && <InlineError message={error} />}
          <button className="button primary wide" type="submit" disabled={busy}>
            {busy && <Loader2 className="spin-icon" size={16} />}
            {busy ? "Signing in" : "Sign in"}
            <ArrowRight size={16} />
          </button>
        </form>
        <section className="summary-panel">
          <h2>Demo credentials</h2>
          <SummaryRow label="Manager" value="manager@onboardiq.local / manager123" />
          <SummaryRow label="Employee" value="employee@onboardiq.local / employee123" />
          <div className="rule-stack">
            <span>Permission model</span>
            <strong>Employees can shortlist and request interview approval. Managers approve interview, complete, reject and delete.</strong>
          </div>
        </section>
      </div>
    </PageFrame>
  );
}

function UserManagement({
  users,
  busy,
  onRefresh,
  onCreate,
  onUpdate
}: {
  users: AdminUser[];
  busy: boolean;
  onRefresh: () => Promise<void>;
  onCreate: (input: {
    name: string;
    email: string;
    password: string;
    role: AdminRole;
    permissions: Partial<RoleCapabilities>;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    input: {
      name?: string;
      password?: string;
      role?: AdminRole;
      permissions?: Partial<RoleCapabilities>;
    }
  ) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string>("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("employee");
  const [permissions, setPermissions] = useState<RoleCapabilities>(
    defaultCapabilitiesForRole("employee")
  );

  const editing = users.find((user) => user.id === editingId);

  function resetForm() {
    setEditingId("");
    setName("");
    setEmail("");
    setPassword("");
    setRole("employee");
    setPermissions(defaultCapabilitiesForRole("employee"));
  }

  function startEdit(user: AdminUser) {
    setEditingId(user.id || "");
    setName(user.name);
    setEmail(user.email);
    setPassword("");
    setRole(user.role);
    setPermissions(effectiveCapabilities(user));
  }

  function changeRole(nextRole: AdminRole) {
    setRole(nextRole);
    setPermissions(defaultCapabilitiesForRole(nextRole));
  }

  function togglePermission(key: keyof RoleCapabilities) {
    setPermissions((current) => ({
      ...current,
      [key]: !current[key]
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (editingId) {
      await onUpdate(editingId, {
        name,
        password,
        role,
        permissions
      });
    } else {
      await onCreate({
        name,
        email,
        password,
        role,
        permissions
      });
    }

    resetForm();
  }

  return (
    <section className="user-management-panel">
      <div className="user-management-header">
        <div>
          <span className="eyebrow">Access control</span>
          <h2>User management</h2>
        </div>
        <button className="button secondary" type="button" onClick={onRefresh} disabled={busy}>
          <RefreshCw size={16} />
          Refresh users
        </button>
      </div>

      <div className="user-management-grid">
        <form className="user-form" onSubmit={submit}>
          <h3>{editing ? "Edit user permissions" : "Create new user"}</h3>
          <div className="form-grid two">
            <TextField label="Full name" value={name} onChange={setName} />
            <TextField
              label="Email"
              type="email"
              value={email}
              disabled={Boolean(editing)}
              onChange={setEmail}
            />
            <TextField
              label={editing ? "New password (optional)" : "Password"}
              type="password"
              value={password}
              onChange={setPassword}
            />
            <SelectField
              label="Role"
              value={role}
              options={[
                { value: "employee", label: "Employee" },
                { value: "manager", label: "Manager" }
              ]}
              onChange={(value) => changeRole(value as AdminRole)}
            />
          </div>

          <div className="permission-grid">
            {permissionFields.map((permission) => (
              <label key={permission.key} className="permission-toggle">
                <input
                  type="checkbox"
                  checked={permissions[permission.key]}
                  onChange={() => togglePermission(permission.key)}
                />
                <span>{permission.label}</span>
              </label>
            ))}
          </div>

          <div className="form-actions">
            <button
              className="button primary"
              type="submit"
              disabled={busy || !name || (!editing && (!email || password.length < 8))}
            >
              {editing ? "Save permissions" : "Create user"}
              <ArrowRight size={16} />
            </button>
            {editing && (
              <button className="button secondary" type="button" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="user-list">
          {users.map((user) => {
            const userCapabilities = effectiveCapabilities(user);
            return (
              <button
                key={user.id || user.email}
                className={cx("user-row", editingId === user.id && "active")}
                type="button"
                onClick={() => startEdit(user)}
              >
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
                <small>{user.role}</small>
                <div className="permission-summary">
                  {permissionFields
                    .filter((permission) => userCapabilities[permission.key])
                    .slice(0, 4)
                    .map((permission) => (
                      <i key={permission.key}>{permission.label}</i>
                    ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function AnalyticsPanel({ stats }: { stats: ApplicationStats }) {
  const maxStatus = Math.max(1, ...Object.values(stats.statusBreakdown));
  const maxCountry = Math.max(1, ...stats.topCountries.map((item) => item.value));

  return (
    <section className="analytics-panel">
      <div className="analytics-card">
        <div className="analytics-title">
          <PieChart size={18} />
          <h2>Workflow distribution</h2>
        </div>
        <div className="bar-list">
          {applicationStatusOptions.map((status) => (
            <MetricBar
              key={status.value}
              label={status.label}
              value={stats.statusBreakdown[status.value]}
              max={maxStatus}
            />
          ))}
        </div>
      </div>
      <div className="analytics-card">
        <div className="analytics-title">
          <Globe2 size={18} />
          <h2>Top countries</h2>
        </div>
        <div className="bar-list">
          {stats.topCountries.length > 0 ? (
            stats.topCountries.map((item) => (
              <MetricBar key={item.label} label={item.label} value={item.value} max={maxCountry} />
            ))
          ) : (
            <span className="empty-metric">No country data yet.</span>
          )}
        </div>
      </div>
      <div className="analytics-card">
        <div className="analytics-title">
          <FileCheck2 size={18} />
          <h2>Submission channels</h2>
        </div>
        <div className="source-mix">
          <div>
            <strong>{stats.sourceBreakdown.online}</strong>
            <span>Online</span>
          </div>
          <div>
            <strong>{stats.sourceBreakdown.pdf}</strong>
            <span>PDF</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function MetricBar({ label, value, max }: { label: string; value: number; max: number }) {
  const width = `${Math.max(4, Math.round((value / max) * 100)).toString()}%`;

  return (
    <div className="metric-bar">
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <i>
        <b style={{ width }} />
      </i>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone
}: {
  icon: typeof Database;
  label: string;
  value: string;
  tone?: "success" | "danger" | "warning";
}) {
  return (
    <div className={cx("stat-card", tone)}>
      <Icon size={20} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function getLatestCandidateNote(application: ApplicationRecord) {
  const noteEvents = [...application.auditTrail]
    .reverse()
    .map((event) => {
      const marker = "Note:";
      const markerIndex = event.detail.indexOf(marker);

      if (markerIndex < 0) {
        return undefined;
      }

      return {
        label: event.detail.slice(markerIndex + marker.length).trim(),
        actor: event.actor,
        createdAt: event.createdAt,
        type: event.type
      };
    })
    .filter(Boolean) as Array<{
    label: string;
    actor: string;
    createdAt: string;
    type: string;
  }>;

  if (noteEvents.length > 0) {
    return noteEvents[0];
  }

  return {
    label: "NEW CANDIDATE",
    actor: "applicant",
    createdAt: application.createdAt,
    type: "submitted"
  };
}

function CandidateNote({
  note
}: {
  note: {
    label: string;
    actor: string;
    createdAt: string;
    type: string;
  };
}) {
  return (
    <div className="candidate-note">
      <span>{note.label}</span>
      <small>
        {note.actor} - {formatDate(note.createdAt)}
      </small>
    </div>
  );
}

function ApplicationDetail({
  application,
  busy,
  user,
  capabilities,
  onStatusChange,
  onDelete
}: {
  application?: ApplicationRecord;
  busy: boolean;
  user: AdminUser;
  capabilities: RoleCapabilities;
  onStatusChange: (id: string, status: ApplicationStatus, note: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [pendingStatus, setPendingStatus] = useState<ApplicationStatus>("needs_review");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (application) {
      const employeeAllowed = ["needs_review", "shortlisted", "invited_to_interview"];
      setPendingStatus(
        !capabilities.canApproveInterview && !employeeAllowed.includes(application.status)
          ? "needs_review"
          : application.status
      );
      setNote("");
    }
  }, [application?.id, application?.status, capabilities.canApproveInterview]);

  if (!application) {
    return (
      <section className="detail-panel">
        <div className="empty-state">
          <FileCheck2 size={32} />
          <span>Submitted applications will appear here.</span>
        </div>
      </section>
    );
  }

  async function submitStatus(event: FormEvent) {
    event.preventDefault();

    if (!application) {
      return;
    }

    await onStatusChange(application.id, pendingStatus, note);
  }

  const statusOptions = capabilities.canApproveInterview
    ? applicationStatusOptions
    : applicationStatusOptions.filter((item) =>
        ["needs_review", "shortlisted", "invited_to_interview"].includes(item.value)
      );
  const latestNote = getLatestCandidateNote(application);

  return (
    <section className="detail-panel">
      <div className="detail-header">
        <div>
          <span className={cx("badge", application.status)}>{statusSummary(application)}</span>
          <h2>{applicantName(application)}</h2>
          <p>{application.email}</p>
          <CandidateNote note={latestNote} />
        </div>
        <strong>{application.intelligence.readinessScore}/100</strong>
      </div>

      <div className="detail-grid">
        <SummaryRow label="Submitted" value={formatDate(application.createdAt)} />
        <SummaryRow label="Source" value={application.source.toUpperCase()} />
        <SummaryRow label="Workflow" value={statusSummary(application)} />
        <SummaryRow label="Eligibility" value={application.eligibilityStatus.toUpperCase()} />
        <SummaryRow label="Education" value={getEducationLabel(application.educationLevel)} />
        <SummaryRow label="Experience" value={getExperienceLabel(application.experienceBand)} />
        <SummaryRow label="Countries" value={application.countries.join(", ") || "Not listed"} />
        <SummaryRow label="Languages" value={application.languages.join(", ")} />
      </div>

      <form className="status-form" onSubmit={submitStatus}>
        <SelectField
          label="Workflow status"
          value={pendingStatus}
          options={statusOptions.map((item) => ({
            value: item.value,
            label:
              !capabilities.canApproveInterview && item.value === "invited_to_interview"
                ? "Request interview approval"
                : item.label
          }))}
          onChange={(value) => setPendingStatus(value as ApplicationStatus)}
        />
        <TextField label="Review note" value={note} onChange={setNote} />
        <button className="button primary" type="submit" disabled={busy}>
          {capabilities.canApproveInterview ? "Update status" : "Submit update"}
          <ArrowRight size={16} />
        </button>
        {capabilities.canDelete && (
          <button
            className="button danger"
            type="button"
            disabled={busy}
            onClick={() => onDelete(application.id)}
          >
            <Trash2 size={16} />
            Delete
          </button>
        )}
      </form>
      <div className="permission-note">
        <UserCheck size={16} />
        <span>
          Signed in as {user.role}.{" "}
          {capabilities.canApproveInterview
            ? "You can approve interview movement and delete records."
            : "Interview movement is sent to a manager for approval."}
        </span>
      </div>

      <div className="intelligence-panel">
        <div className="analytics-title">
          <BrainCircuit size={18} />
          <h3>Screening intelligence</h3>
        </div>
        <p>{application.intelligence.summary}</p>
        <div className="keyword-list">
          {application.intelligence.matchedKeywords.length > 0 ? (
            application.intelligence.matchedKeywords.map((keyword) => (
              <span key={keyword}>{keyword}</span>
            ))
          ) : (
            <span>No domain keywords matched</span>
          )}
        </div>
        <div className="signal-grid">
          {application.intelligence.signals.map((signal) => (
            <div key={signal.label} className={cx("signal-card", signal.tone)}>
              <strong>{signal.label}</strong>
              <span>{signal.description}</span>
              <small>{signal.score} pts</small>
            </div>
          ))}
        </div>
        {application.intelligence.risks.length > 0 && (
          <div className="risk-list">
            {application.intelligence.risks.map((riskItem) => (
              <div key={`${riskItem.label}-${riskItem.detail}`} className={cx("risk-item", riskItem.severity)}>
                <ShieldAlert size={16} />
                <div>
                  <strong>{riskItem.label}</strong>
                  <span>{riskItem.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="decision-list">
        <h3>Decision evidence</h3>
        {(application.eligibilityStatus === "approved"
          ? application.decisionStrengths
          : application.decisionReasons
        ).map((item) => (
          <div key={item} className="decision-evidence">
            {application.eligibilityStatus === "approved" ? (
              <CheckCircle2 size={16} />
            ) : (
              <XCircle size={16} />
            )}
            <span>{item}</span>
          </div>
        ))}
      </div>

      <div className="asset-links">
        <h3>Assets</h3>
        {application.files.cv && (
          <a href={application.files.cv.url} target="_blank" rel="noreferrer">
            <FileText size={16} />
            CV - {application.files.cv.originalName}
          </a>
        )}
        {application.files.photo && (
          <a href={application.files.photo.url} target="_blank" rel="noreferrer">
            <FileText size={16} />
            Photo - {application.files.photo.originalName}
          </a>
        )}
        {application.files.sourcePdf && (
          <a href={application.files.sourcePdf.url} target="_blank" rel="noreferrer">
            <FileText size={16} />
            Source PDF - {application.files.sourcePdf.originalName}
          </a>
        )}
      </div>

      <div className="timeline-panel">
        <h3>Audit timeline</h3>
        {application.auditTrail.map((event) => (
          <div key={event.id} className="timeline-item">
            <CalendarClock size={16} />
            <div>
              <strong>{event.title}</strong>
              <span>{event.detail}</span>
              <small>
                {event.actor} - {formatDate(event.createdAt)}
              </small>
            </div>
          </div>
        ))}
      </div>

      {application.notification && (
        <div className="notification-panel">
          <Mail size={18} />
          <div>
            <strong>Admin notification sent</strong>
            <span>
              {application.notification.channel.toUpperCase()} to {application.notification.recipient}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function ArchitectureView() {
  return (
    <PageFrame eyebrow="Technical rationale" title="Cloud-ready distributed design">
      <div className="architecture-grid">
        <ArchitectureItem
          icon={UserRound}
          title="Applicant client"
          text="React workflow with client-side progress, rule preview, upload handling and PDF intake."
        />
        <ArchitectureItem
          icon={BriefcaseBusiness}
          title="REST API"
          text="Express service exposes validation, application submission, PDF extraction and admin reporting endpoints."
        />
        <ArchitectureItem
          icon={Database}
          title="Persistence boundary"
          text="The prototype stores JSON and files locally, but the repository boundary maps directly to MongoDB, Supabase or S3."
        />
        <ArchitectureItem
          icon={FileCheck2}
          title="Document automation"
          text="The generated fillable PDF uses structured fields, enabling deterministic extraction without paid OCR."
        />
        <ArchitectureItem
          icon={Mail}
          title="Notification service"
          text="Approved entries trigger an admin email. Without SMTP credentials, emails are captured as preview files."
        />
        <ArchitectureItem
          icon={ShieldCheck}
          title="Screening rules"
          text="Business rules are isolated in shared code and tested, so UI, API and documentation stay aligned."
        />
      </div>
      <section className="flow-band">
        <span>Submission</span>
        <ArrowRight size={16} />
        <span>API validation</span>
        <ArrowRight size={16} />
        <span>Rule engine</span>
        <ArrowRight size={16} />
        <span>Storage</span>
        <ArrowRight size={16} />
        <span>Email alert</span>
      </section>
    </PageFrame>
  );
}

function ArchitectureItem({
  icon: Icon,
  title,
  text
}: {
  icon: typeof UserRound;
  title: string;
  text: string;
}) {
  return (
    <article className="architecture-item">
      <Icon size={22} />
      <h2>{title}</h2>
      <p>{text}</p>
    </article>
  );
}

export default App;
