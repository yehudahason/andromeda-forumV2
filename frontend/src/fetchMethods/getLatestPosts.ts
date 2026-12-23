import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";
import type { LatestPost } from "../types";

export class LatestPostsRateLimitError extends Error {}

export async function getLatestPosts(
  page = 1,
  signal?: AbortSignal,
): Promise<LatestPost[]> {
  let token;
  try {
    token = await getToken();
  } catch (e) {
    console.log(e);
    token = null;
  }
  const res = await fetch(
    `${apiUrl}/api/posts/latest?page=${page}`,

    {
      method: "GET",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!res.ok) {
    const message = await res.text();
    if (res.status === 429) {
      throw new LatestPostsRateLimitError(message || "בוצעו יותר מדי בקשות. יש לנסות שוב בעוד דקה.");
    }
    throw new Error(message || "Failed to fetch latest posts");
  }

  return res.json();
}
