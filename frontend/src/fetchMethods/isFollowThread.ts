import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export async function isFollowThread(threadID: number, signal?: AbortSignal): Promise<boolean> {
  const token = await getToken();

  const response = await fetch(`${apiUrl}/api/threads/${threadID}/follow`, {
    method: "GET",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to check thread follow status");
  }

  const data: { following: boolean } = await response.json();

  return data.following;
}
