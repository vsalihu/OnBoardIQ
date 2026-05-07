import { getEducationLabel, getExperienceLabel, getStatusLabel } from "../../shared/rules";
import type { ApplicationRecord } from "../../shared/types";

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function applicantName(application: ApplicationRecord) {
  return `${application.firstName} ${application.surname}`;
}

export function qualificationSummary(application: ApplicationRecord) {
  return `${getEducationLabel(application.educationLevel)} - ${getExperienceLabel(
    application.experienceBand
  )}`;
}

export function statusSummary(application: ApplicationRecord) {
  return getStatusLabel(application.status);
}
