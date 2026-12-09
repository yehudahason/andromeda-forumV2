import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export type CreateForumData = {
  id?: number;
  name: string;
  description: string;
  sort_order: number;
};

export type CreatedForum = {
  id: number;
  name: string;
  description: string;
  sort_order: number;
};

export async function createForum(
  data: CreateForumData,
  signal?: AbortSignal,
): Promise<CreatedForum | undefined> {

  let token: string;
  try {
    token = await getToken();
  } catch (error) {
    console.error("Failed to get auth token:", error);
    return;
  }

  const response = await fetch(`${apiUrl}/api/forums`, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Failed to create forum");
  }

  return response.json();
}
