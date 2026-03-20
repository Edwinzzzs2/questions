const BACKEND_URL =
  typeof window !== "undefined"
    ? ""
    : process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

function buildUrl(path: string): string {
  // Always allow manual override
  if (process.env.NEXT_PUBLIC_API_URL) {
    const override = process.env.NEXT_PUBLIC_API_URL;
    return `${override}${path.startsWith("/") ? "" : "/"}${path}`;
  }

  // In development, hit the backend directly (via CORS) to bypass Next.js proxy's strict 30s timeout
  if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
    return `http://127.0.0.1:8000${path.startsWith("/") ? path : `/${path}`}`;
  }

  const base = typeof window !== "undefined" ? "/api" : BACKEND_URL;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiFetch<T = any>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers);
  // Only set application/json if not already set AND body is not FormData
  if (!headers.has("Content-Type") && !(options?.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(buildUrl(path), {
    ...options,
    headers,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "请求失败");
  }
  return data as T;
}
