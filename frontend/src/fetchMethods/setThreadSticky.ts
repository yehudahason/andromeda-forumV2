import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export async function setThreadSticky(id: number, sticky: boolean): Promise<void> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const response = await fetch(`${apiUrl}/api/threads/${id}/sticky`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sticky }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message.trim() || "Failed to update thread pin");
  }
}
