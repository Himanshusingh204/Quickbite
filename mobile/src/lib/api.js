export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3001/api";

export const ASSET_BASE_URL = API_URL.replace(/\/api\/?$/, "");

export function resolveImageUrl(imagePath) {
  if (!imagePath || imagePath.endsWith(".svg")) return null;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  if (imagePath.startsWith("/")) return `${ASSET_BASE_URL}${imagePath}`;
  return null;
}

async function request(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Network error. Check your API URL and connection.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const fetchMenu = () => request("/menu");
export const fetchSettings = () => request("/settings");
export const sendContact = (payload) =>
  request("/contact", { method: "POST", body: payload });
export const sendReservation = (payload) =>
  request("/reservations", { method: "POST", body: payload });
