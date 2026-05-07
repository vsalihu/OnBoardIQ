import { MongoClient, type Collection } from "mongodb";
import type { ApplicationRecord, AdminUser } from "../../shared/types";

export interface StoredAdminUser extends Omit<AdminUser, "id"> {
  id: string;
  passwordHash: string;
  createdAt: string;
  updatedAt?: string;
}

let client: MongoClient | undefined;

export function mongoEnabled() {
  return Boolean(process.env.MONGODB_URI);
}

export async function applicationsCollection(): Promise<Collection<ApplicationRecord>> {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
  }

  const db = client.db(process.env.MONGODB_DB || "onboardiq");
  const collection = db.collection<ApplicationRecord>("applications");
  await collection.createIndex({ id: 1 }, { unique: true });
  await collection.createIndex({ createdAt: -1 });
  await collection.createIndex({ status: 1 });
  return collection;
}

export async function adminsCollection(): Promise<Collection<StoredAdminUser>> {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
  }

  const db = client.db(process.env.MONGODB_DB || "onboardiq");
  const collection = db.collection<StoredAdminUser>("admins");
  await collection.createIndex({ email: 1 }, { unique: true });
  return collection;
}
