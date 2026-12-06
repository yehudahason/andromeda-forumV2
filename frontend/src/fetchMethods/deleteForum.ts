import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export async function deleteForum(id: number, signal?: AbortSignal) {
  let token;
  try {
    token = await getToken();
  } catch (e) {
    console.log(e);
    return "error processing token";
  }
  const response = await fetch(`${apiUrl}/api/forums/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || "Failed to delete forum");
  }
}
