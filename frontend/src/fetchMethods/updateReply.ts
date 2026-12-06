import { apiUrl } from "../lib/apiUrl";
import type { Post } from "../components/PostComposer";
import getToken from "../lib/getToken";

export async function updateReply(item: Post, replyID: string) {
  const token = await getToken();

  const res = await fetch(
    `${apiUrl}/api/replies/${replyID}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        post: item.content,
        notify: item.notify,
      }),
    },
  );

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to update reply");
  }

  return res.json();
}
