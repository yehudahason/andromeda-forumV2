const configuredUrl = import.meta.env.VITE_API_URL?.trim();

if (!configuredUrl) {
  throw new Error("Set VITE_API_URL in the frontend environment.");
}

export const apiUrl = configuredUrl.replace(/\/+$/, "");
