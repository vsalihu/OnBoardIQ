import { applicationStatusOptions, educationOptions, experienceOptions } from "./options";
import type {
  ApplicantProfile,
  ApplicationStatus,
  DecisionResult,
  EducationLevel,
  ExperienceBand
} from "./types";

const educationRank = new Map<EducationLevel, number>(
  educationOptions.map((item) => [item.value, item.rank])
);

const experienceScore = new Map<ExperienceBand, number>(
  experienceOptions.map((item) => [item.value, item.score])
);

export function evaluateApplication(profile: ApplicantProfile): DecisionResult {
  const rank = educationRank.get(profile.educationLevel) ?? 0;
  const expScore = experienceScore.get(profile.experienceBand) ?? 0;
  const reasons: string[] = [];
  const strengths: string[] = [];

  if (rank < 2) {
    reasons.push("Minimum education threshold was not met. College level or above is required.");
  } else {
    strengths.push("Education threshold met.");
  }

  if (profile.experienceBand === "less_than_5") {
    reasons.push("Minimum experience threshold was not met. Five or more years are required.");
  } else {
    strengths.push("Experience threshold met.");
  }

  const countrySignal = Math.min(profile.countries.length, 4) * 4;
  const languageSignal = Math.min(profile.languages.length, 4) * 3;
  const extraSignal = profile.extraContext.length > 60 || profile.unlistedCountries.length > 0 ? 6 : 0;
  const educationSignal = Math.min(rank * 8, 32);
  const score = Math.min(100, educationSignal + expScore + countrySignal + languageSignal + extraSignal);

  if (profile.countries.length > 0) {
    strengths.push(`${profile.countries.length} country experience entr${profile.countries.length === 1 ? "y" : "ies"} supplied.`);
  }

  if (profile.languages.length > 1) {
    strengths.push("Multi-language capability supplied.");
  }

  const approved = reasons.length === 0;

  return {
    status: approved ? "approved" : "rejected",
    score,
    maxScore: 100,
    reasons,
    strengths,
    nextStep: approved
      ? "Collect CV and photograph, then notify the administrator."
      : "Close the application politely and record no further onboarding assets."
  };
}

export function getEducationLabel(value: EducationLevel): string {
  return educationOptions.find((item) => item.value === value)?.label ?? value;
}

export function getExperienceLabel(value: ExperienceBand): string {
  return experienceOptions.find((item) => item.value === value)?.label ?? value;
}

export function getStatusLabel(value: ApplicationStatus): string {
  return applicationStatusOptions.find((item) => item.value === value)?.label ?? value;
}
