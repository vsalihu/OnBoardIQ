import { promises as fs } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  continentOptions,
  educationOptions,
  experienceOptions,
  genderOptions,
  languageOptions
} from "../../shared/options";
import { applicantProfileSchema } from "../../shared/validation";
import type { ApplicantProfile } from "../../shared/types";

function csvToList(value: string | undefined): string[] {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getFieldText(form: ReturnType<PDFDocument["getForm"]>, name: string): string {
  try {
    return form.getTextField(name).getText() || "";
  } catch {
    return "";
  }
}

function getDropdownValue(form: ReturnType<PDFDocument["getForm"]>, name: string): string {
  try {
    return form.getDropdown(name).getSelected()[0] || "";
  } catch {
    return "";
  }
}

export async function createApplicationPdf(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const form = pdfDoc.getForm();
  const headingFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.09, 0.13, 0.12);
  const muted = rgb(0.39, 0.43, 0.41);
  const accent = rgb(0.02, 0.48, 0.45);

  page.drawText("OnboardIQ Contractor Application", {
    x: 48,
    y: 742,
    size: 22,
    font: headingFont,
    color: ink
  });
  page.drawText("Complete the fillable fields, save the PDF, then upload it with CV and photo.", {
    x: 48,
    y: 718,
    size: 10,
    font: bodyFont,
    color: muted
  });

  const drawLabel = (label: string, x: number, y: number) => {
    page.drawText(label, { x, y: y + 24, size: 9, font: headingFont, color: ink });
  };

  const addText = (name: string, label: string, x: number, y: number, width = 230, height = 24) => {
    drawLabel(label, x, y);
    const field = form.createTextField(name);
    field.addToPage(page, {
      x,
      y,
      width,
      height,
      borderColor: accent,
      textColor: ink,
      backgroundColor: rgb(1, 1, 1)
    });
  };

  const addDropdown = (
    name: string,
    label: string,
    options: readonly string[],
    x: number,
    y: number,
    width = 230
  ) => {
    drawLabel(label, x, y);
    const field = form.createDropdown(name);
    field.addOptions([...options]);
    field.addToPage(page, {
      x,
      y,
      width,
      height: 24,
      borderColor: accent,
      textColor: ink,
      backgroundColor: rgb(1, 1, 1)
    });
  };

  addText("surname", "Surname / Family Name", 48, 664);
  addText("firstName", "First Name", 324, 664);
  addText("email", "Email Address", 48, 604);
  addDropdown("gender", "Gender", genderOptions, 324, 604);
  addDropdown(
    "educationLevel",
    "Highest Level of Education",
    educationOptions.map((item) => item.value),
    48,
    544
  );
  addText("dob", "Date of Birth (yyyy-mm-dd)", 324, 544);
  addDropdown(
    "experienceBand",
    "Years of Experience",
    experienceOptions.map((item) => item.value),
    48,
    484
  );
  addDropdown("continent", "Primary Region", continentOptions, 324, 484);
  addText("countries", "Countries Worked In (comma separated)", 48, 424, 506);
  addText("unlistedCountries", "Relevant Countries Not Listed", 48, 364, 506);
  addText("languages", "Languages Spoken (comma separated)", 48, 304, 506);
  addText("extraContext", "Anything Else Relevant", 48, 164, 506, 104);

  page.drawText(`Accepted languages: ${languageOptions.join(", ")}`, {
    x: 48,
    y: 132,
    size: 8,
    font: bodyFont,
    color: muted
  });

  return pdfDoc.save();
}

export async function parseApplicationPdf(filePath: string): Promise<ApplicantProfile> {
  const pdfBytes = await fs.readFile(filePath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const form = pdfDoc.getForm();
  const payload = {
    surname: getFieldText(form, "surname"),
    firstName: getFieldText(form, "firstName"),
    email: getFieldText(form, "email"),
    gender: getDropdownValue(form, "gender"),
    educationLevel: getDropdownValue(form, "educationLevel"),
    dob: getFieldText(form, "dob"),
    experienceBand: getDropdownValue(form, "experienceBand"),
    continent: getDropdownValue(form, "continent"),
    countries: csvToList(getFieldText(form, "countries")),
    unlistedCountries: getFieldText(form, "unlistedCountries"),
    languages: csvToList(getFieldText(form, "languages")),
    extraContext: getFieldText(form, "extraContext"),
    source: "pdf"
  };

  return applicantProfileSchema.parse(payload);
}
