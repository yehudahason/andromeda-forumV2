import { apiUrl } from "../lib/apiUrl";

export async function getReplyPosition(
  threadID: number,
  replyID: string,
  signal?: AbortSignal,
): Promise<number> {
  const res = await fetch(`${apiUrl}/api/replies/${threadID}/${replyID}/position`, { signal });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to get reply position");
  }

  const data: { position: number } = await res.json();

  return data.position;
}
