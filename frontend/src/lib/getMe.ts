import { apiUrl } from "./apiUrl";
import getToken from "./getToken";
import { supabase } from "./supabase";
export async function getMe(signal?: AbortSignal) {
  let token = null;
  try {
    token = await getToken();
  } catch (e) {
    if (e instanceof Error) console.log(e.message);
  }
  if (!token) return null;
  try {
    const res = await fetch(`${apiUrl}/api/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal,
    });

    if (res.status === 403) {
      if (token === await getToken()) {
        await supabase.auth.signOut({ scope: "local" });
      }
      return null;
    }
    if (res.status === 401) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Failed to fetch user: ${res.status}`);
    }
    return await res.json();
  } catch (e) {
    if (e instanceof Error) {
      console.error("getMe:", e.message);
    }

    return null;
  }
}
