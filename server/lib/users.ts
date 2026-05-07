import { promises as fs } from "node:fs";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import type { AdminRole, AdminUser, RoleCapabilities } from "../../shared/types";
import { adminsCollection, mongoEnabled, type StoredAdminUser } from "./mongo";
import { dataDir } from "./paths";

const adminsFile = `${dataDir}/admins.json`;

const defaultUsers: Array<AdminUser & { password: string }> = [
  {
    id: "manager-demo",
    name: "Operations Manager",
    email: "manager@onboardiq.local",
    role: "manager",
    permissions: {},
    password: "manager123"
  },
  {
    id: "employee-demo",
    name: "Onboarding Employee",
    email: "employee@onboardiq.local",
    role: "employee",
    permissions: {},
    password: "employee123"
  }
];

function publicUser(user: StoredAdminUser): AdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions || {}
  };
}

async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

async function readLocalAdmins(): Promise<StoredAdminUser[]> {
  await fs.mkdir(dataDir, { recursive: true });

  try {
    return JSON.parse(await fs.readFile(adminsFile, "utf8")) as StoredAdminUser[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function writeLocalAdmins(users: StoredAdminUser[]) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(adminsFile, `${JSON.stringify(users, null, 2)}\n`, "utf8");
}

async function ensureDefaultUsers() {
  if (mongoEnabled()) {
    const collection = await adminsCollection();
    await Promise.all(
      defaultUsers.map(async (user) => {
        const existing = await collection.findOne({ email: user.email.toLowerCase() });

        if (!existing) {
          await collection.insertOne({
            id: user.id || nanoid(10),
            name: user.name,
            email: user.email.toLowerCase(),
            role: user.role,
            permissions: user.permissions,
            passwordHash: await hashPassword(user.password),
            createdAt: new Date().toISOString()
          });
        }
      })
    );
    return;
  }

  const users = await readLocalAdmins();
  let changed = false;

  for (const user of defaultUsers) {
    if (!users.some((item) => item.email === user.email.toLowerCase())) {
      users.push({
        id: user.id || nanoid(10),
        name: user.name,
        email: user.email.toLowerCase(),
        role: user.role,
        permissions: user.permissions,
        passwordHash: await hashPassword(user.password),
        createdAt: new Date().toISOString()
      });
      changed = true;
    }
  }

  if (changed) {
    await writeLocalAdmins(users);
  }
}

export async function authenticateAdmin(
  email: string,
  password: string
): Promise<AdminUser | undefined> {
  await ensureDefaultUsers();
  const normalizedEmail = email.toLowerCase();
  const user = mongoEnabled()
    ? await (await adminsCollection()).findOne({ email: normalizedEmail }, { projection: { _id: 0 } })
    : (await readLocalAdmins()).find((item) => item.email === normalizedEmail);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return undefined;
  }

  return publicUser(user);
}

export function roleCapabilities(userOrRole: AdminRole | Pick<AdminUser, "role" | "permissions">): RoleCapabilities {
  const role = typeof userOrRole === "string" ? userOrRole : userOrRole.role;
  const permissions = typeof userOrRole === "string" ? {} : userOrRole.permissions || {};
  const base: RoleCapabilities = {
    canRead: true,
    canApproveApplication: true,
    canRequestInterview: true,
    canApproveInterview: role === "manager",
    canCompleteOnboarding: role === "manager",
    canReject: role === "manager",
    canDelete: role === "manager",
    canManageUsers: role === "manager"
  };

  return { ...base, ...permissions };
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  await ensureDefaultUsers();

  if (mongoEnabled()) {
    const users = await (await adminsCollection())
      .find({}, { projection: { _id: 0, passwordHash: 0 } })
      .sort({ role: -1, name: 1 })
      .toArray();
    return users.map((user) => publicUser(user as StoredAdminUser));
  }

  return (await readLocalAdmins()).map(publicUser);
}

export async function createAdminUser(input: {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  permissions?: Partial<RoleCapabilities>;
}): Promise<AdminUser> {
  await ensureDefaultUsers();
  const now = new Date().toISOString();
  const user: StoredAdminUser = {
    id: nanoid(10),
    name: input.name,
    email: input.email.toLowerCase(),
    role: input.role,
    permissions: input.permissions || {},
    passwordHash: await hashPassword(input.password),
    createdAt: now,
    updatedAt: now
  };

  if (mongoEnabled()) {
    await (await adminsCollection()).insertOne(user);
    return publicUser(user);
  }

  const users = await readLocalAdmins();
  if (users.some((item) => item.email === user.email)) {
    throw new Error("A user with this email already exists.");
  }

  users.push(user);
  await writeLocalAdmins(users);
  return publicUser(user);
}

export async function updateAdminUser(
  id: string,
  input: {
    name?: string;
    role?: AdminRole;
    permissions?: Partial<RoleCapabilities>;
    password?: string;
  }
): Promise<AdminUser | undefined> {
  await ensureDefaultUsers();
  const patch: Partial<StoredAdminUser> = {
    updatedAt: new Date().toISOString()
  };

  if (input.name !== undefined) patch.name = input.name;
  if (input.role !== undefined) patch.role = input.role;
  if (input.permissions !== undefined) patch.permissions = input.permissions;
  if (input.password) patch.passwordHash = await hashPassword(input.password);

  if (mongoEnabled()) {
    const collection = await adminsCollection();
    await collection.updateOne({ id }, { $set: patch });
    const updated = await collection.findOne({ id }, { projection: { _id: 0 } });
    return updated ? publicUser(updated) : undefined;
  }

  const users = await readLocalAdmins();
  const index = users.findIndex((user) => user.id === id);

  if (index < 0) {
    return undefined;
  }

  users[index] = { ...users[index], ...patch };
  await writeLocalAdmins(users);
  return publicUser(users[index]);
}
