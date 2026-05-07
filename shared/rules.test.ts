import { describe, expect, it } from "vitest";
import { evaluateApplication } from "./rules";
import type { ApplicantProfile } from "./types";

const baseProfile: ApplicantProfile = {
  surname: "Mason",
  firstName: "Ari",
  email: "ari.mason@example.com",
  gender: "Prefer not to say",
  educationLevel: "bachelors",
  dob: "1992-04-12",
  experienceBand: "5_plus",
  continent: "Europe",
  countries: ["United Kingdom", "Germany"],
  unlistedCountries: "",
  languages: ["English", "German"],
  extraContext: "Cloud migration and vendor onboarding experience.",
  source: "online"
};

describe("application rules", () => {
  it("approves applicants who meet education and experience thresholds", () => {
    const result = evaluateApplication(baseProfile);
    expect(result.status).toBe("approved");
    expect(result.reasons).toHaveLength(0);
  });

  it("rejects applicants below the education threshold", () => {
    const result = evaluateApplication({ ...baseProfile, educationLevel: "high_school" });
    expect(result.status).toBe("rejected");
    expect(result.reasons[0]).toContain("education");
  });

  it("rejects applicants with less than five years of experience", () => {
    const result = evaluateApplication({ ...baseProfile, experienceBand: "less_than_5" });
    expect(result.status).toBe("rejected");
    expect(result.reasons[0]).toContain("experience");
  });
});
