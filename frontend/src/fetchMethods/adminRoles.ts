import { apiUrl } from "../lib/apiUrl";

export type UserRole = "admin" | "moderator" | "user" | "banned";

export type RoleUser = {
  id: string;
  name: string;
  role: UserRole;
};

export class AdminRolesError extends Error {
  readonly status: number;
  readonly retryAfterSeconds: number;

  constructor(status: number, retryAfterSeconds = 0) {
    super(`Role management request failed (${status})`);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function request(path: string, password: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  headers.set("Authorization", `Bearer ${password}`);
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers,
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    throw new AdminRolesError(response.status, Number(response.headers.get("Retry-After")));
  }
  return response;
}

export async function verifyAdminPassword(password: string) {
  await request("/api/admin/unlock", password, { method: "POST" });
}

export async function getRoleUsers(
  password: string,
  signal?: AbortSignal,
): Promise<RoleUser[]> {
  const response = await request("/api/admin/users", password, { signal });
  return (await response.json()) ?? [];
}

export async function setUserRole(
  password: string,
  id: string,
  role: UserRole,
  signal?: AbortSignal,
) {
  await request(`/api/admin/users/${encodeURIComponent(id)}/role`, password, {
    method: "PATCH",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
}
