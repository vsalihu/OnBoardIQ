export const genderOptions = ["Female", "Male", "Non-binary", "Prefer not to say"] as const;

export const educationOptions = [
  { value: "phd", label: "PhD", rank: 5 },
  { value: "masters", label: "Masters", rank: 4 },
  { value: "bachelors", label: "Bachelor's Degree", rank: 3 },
  { value: "college", label: "College", rank: 2 },
  { value: "high_school", label: "High School", rank: 1 },
  { value: "none", label: "None", rank: 0 }
] as const;

export const experienceOptions = [
  { value: "10_plus", label: "10+ years", score: 30 },
  { value: "5_plus", label: "5+ years", score: 22 },
  { value: "less_than_5", label: "Less than 5 years", score: 5 }
] as const;

export const continentOptions = [
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
  "Continue Application"
] as const;

export const countryOptionsByContinent: Record<string, string[]> = {
  Africa: ["Egypt", "Ghana", "Kenya", "Morocco", "Nigeria", "South Africa"],
  Asia: ["China", "India", "Japan", "Malaysia", "Singapore", "United Arab Emirates"],
  Europe: ["France", "Germany", "Ireland", "Netherlands", "Spain", "United Kingdom"],
  "North America": ["Canada", "Mexico", "United States"],
  Oceania: ["Australia", "New Zealand"],
  "South America": ["Argentina", "Brazil", "Chile", "Colombia"],
  "Continue Application": []
};

export const languageOptions = [
  "Arabic",
  "English",
  "French",
  "German",
  "Hindi",
  "Mandarin",
  "Portuguese",
  "Spanish",
  "Urdu",
  "Other"
] as const;

export const applicationStatusOptions = [
  { value: "auto_approved", label: "Auto approved" },
  { value: "needs_review", label: "Needs review" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview_requested", label: "Interview requested" },
  { value: "invited_to_interview", label: "Invited to interview" },
  { value: "onboarding_complete", label: "Onboarding complete" },
  { value: "rejected", label: "Rejected" }
] as const;
