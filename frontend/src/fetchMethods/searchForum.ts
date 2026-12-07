import { apiUrl } from "../lib/apiUrl";

type ForumSearchResponse = {
  results: {
    thread_id: number;
    forum_id: number;
    forum_name: string;
    title: string;
    excerpt: string;
    is_reply: boolean;
  }[];
  has_next: boolean;
};

export async function searchForum(
  query: string,
  page: number,
  signal?: AbortSignal,
): Promise<ForumSearchResponse> {
  const params = new URLSearchParams({ q: query, page: String(page) });
  const response = await fetch(`${apiUrl}/api/search?${params}`, { signal });
  if (!response.ok) throw new Error("לא הצלחנו לחפש בפורום. אפשר לנסות שוב.");
  return response.json();
}
