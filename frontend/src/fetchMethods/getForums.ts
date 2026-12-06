import { apiUrl } from "../lib/apiUrl";
import type { ForumType } from "../types";

export async function getForums(): Promise<ForumType[]> {
  const response = await fetch(`${apiUrl}/api/forums`);

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || "Failed to get forums");
  }

  return response.json();
}
