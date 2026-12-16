import type { User } from "../types";

export function canModerateContent(role: string | undefined): boolean {
  return role === "admin" || role === "moderator";
}

export function canEditContent(
  user: User | null,
  authorId: string | null | undefined,
): boolean {
  return (
    user !== null &&
    user.role !== "banned" &&
    (user.id === authorId || canModerateContent(user.role))
  );
}
