import multer from "multer";
import path from "node:path";
import { nanoid } from "nanoid";
import type { UploadedAsset } from "../../shared/types";
import { uploadDir } from "./paths";

const allowedMimeTypesByField: Record<string, Set<string>> = {
  cv: new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ]),
  photo: new Set(["image/jpeg", "image/png", "image/webp"]),
  applicationPdf: new Set(["application/pdf"])
};

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => {
    callback(null, uploadDir);
  },
  filename: (_request, file, callback) => {
    const safeBaseName = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-z0-9-_]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    callback(null, `${Date.now()}-${nanoid(8)}-${safeBaseName}${path.extname(file.originalname)}`);
  }
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 3
  },
  fileFilter: (_request, file, callback) => {
    const allowedTypes = allowedMimeTypesByField[file.fieldname];

    if (!allowedTypes || !allowedTypes.has(file.mimetype)) {
      callback(new Error(`Unsupported file type for ${file.fieldname}.`));
      return;
    }

    callback(null, true);
  }
});

export function toUploadedAsset(file: Express.Multer.File): UploadedAsset {
  return {
    originalName: file.originalname,
    storedName: file.filename,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`
  };
}

export function firstFile(
  files: Express.Multer.File[] | { [fieldname: string]: Express.Multer.File[] } | undefined,
  field: string
): Express.Multer.File | undefined {
  if (!files || Array.isArray(files)) {
    return undefined;
  }

  return files[field]?.[0];
}
