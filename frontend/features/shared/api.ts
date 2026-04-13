const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:7011";
const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || "";
const DEV_DIRECT_BACKEND_URL =
  process.env.NODE_ENV === "development" ? "http://127.0.0.1:7011" : "";

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

export function buildUrl(path: string): string {
  const normalizedPath = normalizePath(path);

  // Optional explicit browser/server override.
  if (PUBLIC_API_URL) {
    return `${trimTrailingSlash(PUBLIC_API_URL)}${normalizedPath}`;
  }

  // In local dev, call FastAPI directly to avoid Next's multipart proxy instability.
  if (typeof window !== "undefined") {
    if (DEV_DIRECT_BACKEND_URL) {
      return `${trimTrailingSlash(DEV_DIRECT_BACKEND_URL)}${normalizedPath}`;
    }
    return `/api${normalizedPath}`;
  }

  // Server-side requests call backend directly.
  return `${trimTrailingSlash(BACKEND_URL)}${normalizedPath}`;
}

export async function apiFetch<T = any>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers);
  if (!headers.has("Content-Type") && !(options?.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(buildUrl(path), {
    ...options,
    headers,
  });

  const rawText = await res.text();
  let data: any = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!res.ok) {
    if (data && typeof data === "object") {
      throw new Error(data?.detail || data?.message || `请求失败 (${res.status})`);
    }
    if (typeof data === "string" && data.trim()) {
      throw new Error(data.trim());
    }
    throw new Error(`请求失败 (${res.status})`);
  }
  return (data ?? {}) as T;
}
