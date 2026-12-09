import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

type UploadResponse = {
  url: string;
};
export async function uploadToS3(formData: FormData, signal?: AbortSignal) {
  const token = await getToken();
  const response = await fetch(`${apiUrl}/api/upload`, {
    method: "POST",
    signal,

    headers: {
      Authorization: `Bearer ${token}`,
    },

    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();

    throw new Error(text || `Upload failed: ${response.status}`);
  }

  const data: UploadResponse = await response.json();
  return data;
}
