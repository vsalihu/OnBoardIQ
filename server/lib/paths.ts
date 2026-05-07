import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);

export const projectRoot = path.resolve(currentDir, "..", "..");
export const dataDir = path.join(projectRoot, "server", "data");
export const uploadDir = path.join(projectRoot, "server", "uploads");
export const outboxDir = path.join(dataDir, "outbox");
export const applicationsFile = path.join(dataDir, "applications.json");
