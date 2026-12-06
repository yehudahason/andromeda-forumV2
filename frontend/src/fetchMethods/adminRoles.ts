const apiUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:4000" : "https://api.pitron-halomot.org");

export type UserRole = "admin" | "moderator" | "user";

export type RoleUser = {
  id: string;
  name: string;
  role: UserRole;
};

export class AdminRolesError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Role management request failed (${status})`);
    this.status = status;
  }
}

async function request(path: string, password: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  headers.set("Authorization", `Bearer ${password}`);
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${path}`, {
    ...options,
    headers,
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new AdminRolesError(response.status);
  return response;
}

export async function getRoleUsers(password: string): Promise<RoleUser[]> {
  const response = await request("/api/admin/users", password);
  return (await response.json()) ?? [];
}

export async function setUserRole(password: string, id: string, role: UserRole) {
  await request(`/api/admin/users/${encodeURIComponent(id)}/role`, password, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
}
