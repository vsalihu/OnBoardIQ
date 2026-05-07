import type {
  AuthResponse,
  ApplicantProfile,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationStats,
  DecisionResult,
  RoleCapabilities,
  AdminUser,
  AdminRole
} from "../../shared/types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof payload.message === "string" ? payload.message : "The request could not be completed.";
    throw new Error(message);
  }

  return payload as T;
}

export async function evaluateProfile(profile: ApplicantProfile): Promise<DecisionResult> {
  const response = await fetch(`${API_BASE}/api/applications/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile)
  });
  const payload = await parseResponse<{ decision: DecisionResult }>(response);
  return payload.decision;
}

export async function submitOnlineApplication(
  profile: ApplicantProfile,
  cv?: File,
  photo?: File
): Promise<ApplicationRecord> {
  const data = new FormData();
  data.append("payload", JSON.stringify(profile));

  if (cv) {
    data.append("cv", cv);
  }

  if (photo) {
    data.append("photo", photo);
  }

  const response = await fetch(`${API_BASE}/api/applications`, {
    method: "POST",
    body: data
  });
  const payload = await parseResponse<{ application: ApplicationRecord }>(response);
  return payload.application;
}

export async function submitPdfApplication(
  applicationPdf: File,
  cv?: File,
  photo?: File
): Promise<ApplicationRecord> {
  const data = new FormData();
  data.append("applicationPdf", applicationPdf);

  if (cv) {
    data.append("cv", cv);
  }

  if (photo) {
    data.append("photo", photo);
  }

  const response = await fetch(`${API_BASE}/api/applications/pdf`, {
    method: "POST",
    body: data
  });
  const payload = await parseResponse<{ application: ApplicationRecord }>(response);
  return payload.application;
}

export async function listApplications(token: string): Promise<{
  applications: ApplicationRecord[];
  stats: ApplicationStats;
  user?: AdminUser;
  capabilities?: RoleCapabilities;
}> {
  const response = await fetch(`${API_BASE}/api/applications`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  return parseResponse(response);
}

export function pdfTemplateUrl() {
  return `${API_BASE}/api/applications/pdf/template/download`;
}

export async function loginAdmin(email: string, password: string): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  return parseResponse(response);
}

export async function updateApplicationStatus(
  token: string,
  id: string,
  status: ApplicationStatus,
  note: string
): Promise<ApplicationRecord> {
  const response = await fetch(`${API_BASE}/api/applications/${id}/status`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ status, note })
  });
  const payload = await parseResponse<{ application: ApplicationRecord }>(response);
  return payload.application;
}

export async function deleteApplication(token: string, id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/applications/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(
      typeof payload.message === "string" ? payload.message : "Unable to delete application."
    );
  }
}

export async function listAdminUsers(token: string): Promise<AdminUser[]> {
  const response = await fetch(`${API_BASE}/api/users`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  const payload = await parseResponse<{ users: AdminUser[] }>(response);
  return payload.users;
}

export async function createAdminUser(
  token: string,
  user: {
    name: string;
    email: string;
    password: string;
    role: AdminRole;
    permissions: Partial<RoleCapabilities>;
  }
): Promise<AdminUser> {
  const response = await fetch(`${API_BASE}/api/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(user)
  });
  const payload = await parseResponse<{ user: AdminUser }>(response);
  return payload.user;
}

export async function updateAdminUser(
  token: string,
  id: string,
  user: {
    name?: string;
    password?: string;
    role?: AdminRole;
    permissions?: Partial<RoleCapabilities>;
  }
): Promise<AdminUser> {
  const response = await fetch(`${API_BASE}/api/users/${id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(user)
  });
  const payload = await parseResponse<{ user: AdminUser }>(response);
  return payload.user;
}
