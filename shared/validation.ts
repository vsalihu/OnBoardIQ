import { z } from "zod";
import {
  continentOptions,
  educationOptions,
  experienceOptions,
  genderOptions,
  languageOptions
} from "./options";

const optionValues = <T extends readonly unknown[]>(values: T) =>
  values as unknown as readonly [T[number], ...T[number][]];

export const applicantProfileSchema = z.object({
  surname: z.string().trim().min(2, "Surname is required").max(80),
  firstName: z.string().trim().min(2, "First name is required").max(80),
  email: z.string().trim().email("A valid email address is required").max(160),
  gender: z.enum(optionValues(genderOptions)),
  educationLevel: z.enum(optionValues(educationOptions.map((item) => item.value))),
  dob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must use yyyy-mm-dd"),
  experienceBand: z.enum(optionValues(experienceOptions.map((item) => item.value))),
  continent: z.enum(optionValues(continentOptions)),
  countries: z.array(z.string().trim().min(1)).default([]),
  unlistedCountries: z.string().trim().max(300).default(""),
  languages: z
    .array(z.string().trim().min(1))
    .min(1, "At least one language is required")
    .refine(
      (values) =>
        values.every((value) => languageOptions.includes(value as (typeof languageOptions)[number])),
      "One or more selected languages are invalid"
    ),
  extraContext: z.string().trim().max(1200).default(""),
  source: z.enum(["online", "pdf"]).default("online")
});

export type ApplicantProfileInput = z.infer<typeof applicantProfileSchema>;
