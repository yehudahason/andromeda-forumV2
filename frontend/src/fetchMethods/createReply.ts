import { apiUrl } from "../lib/apiUrl";
import type { Post } from "../components/PostComposer";
import getToken from "../lib/getToken";
import { getReplyPosition } from "./getReplyPosition";

export async function createReply(
  item: Post,
  forum_id: number,
  thread_id: number,
  signal?: AbortSignal,
) {
  const token = await getToken();
  const res = await fetch(
    `${apiUrl}/api/forums/${forum_id}/threads/${thread_id}/replies`,
    {
      method: "POST",
      signal,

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
    throw new Error(message || "Failed to create reply");
  }
  const data = await res.json();
  let position = await getReplyPosition(thread_id, data.id);
  position = Math.ceil(position / 14);
  const postLink = `/forum/${forum_id}/${thread_id}?tpage=${position}#${data.id}`;
  return postLink;
}
