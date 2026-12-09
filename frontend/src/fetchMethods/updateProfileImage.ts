import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

export async function updateProfileImage(imageUrl: string, signal?: AbortSignal) {
  const accessToken = await getToken();
  const response = await fetch(`${apiUrl}/api/me/image`, {
    method: "PATCH",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      image_url: imageUrl,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to update profile image");
  }

  return response.json();
}
