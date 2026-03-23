const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:7011";

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

export function buildUrl(path: string): string {
  const normalizedPath = normalizePath(path);

  // Optional explicit browser/server override.
  if (process.env.NEXT_PUBLIC_API_URL?.trim()) {
    return `${trimTrailingSlash(process.env.NEXT_PUBLIC_API_URL)}${normalizedPath}`;
  }

  // Browser requests go through Next.js rewrite proxy.
  if (typeof window !== "undefined") {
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

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "请求失败");
  }
  return data as T;
}