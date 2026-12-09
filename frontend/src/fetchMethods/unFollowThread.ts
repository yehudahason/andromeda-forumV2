import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export async function unFollowThread(threadID: number, signal?: AbortSignal) {
  let token;
  try {
    token = await getToken();
  } catch (e) {
    console.log(e);
    return "error processing token";
  }
  const response = await fetch(`${apiUrl}/api/threads/${threadID}/follow`, {
    method: "DELETE",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to unfollow thread");
  }

  return "unfollow thread successfully";
}
