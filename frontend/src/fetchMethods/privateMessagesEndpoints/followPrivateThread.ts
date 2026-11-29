import { privateRequest } from "./privateRequest";

// DELETE /api/private/threads/{id}
export function followPrivateThread(
  threadID: number,
  signal?: AbortSignal,
): Promise<void> {
  return privateRequest<void>(`/api/private/threads/${threadID}/follow`, {
    method: "POST",
    signal,
  });
}
