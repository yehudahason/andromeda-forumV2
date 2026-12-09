import { apiUrl } from "../lib/apiUrl";
import type { Post } from "../components/PostComposer";
import getToken from "../lib/getToken";

export async function updateThread(item: Post, threadID: number, signal?: AbortSignal) {
  const token = await getToken();

  const res = await fetch(
    `${apiUrl}/api/threads/${threadID}`,
    {
      method: "PUT",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: item.title,
        content: item.content,
        notify: item.notify,
      }),
    },
  );

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to update thread");
  }

  return res.json();
}
