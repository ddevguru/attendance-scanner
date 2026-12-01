const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const csrfToken = getCookie("csrf_access_token");
  if (csrfToken && !headers.has("X-CSRF-TOKEN")) {
    headers.set("X-CSRF-TOKEN", csrfToken);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && retryOn401 && !path.startsWith("/auth/")) {
    const refreshCsrf = getCookie("csrf_refresh_token");
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: refreshCsrf ? { "X-CSRF-TOKEN": refreshCsrf } : {},
    });
    if (refreshRes.ok) {
      return apiFetch<T>(path, options, false);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || "Request failed") as Error & {
      error_code?: string;
      status?: number;
    };
    err.error_code = data.error_code;
    err.status = res.status;
    throw err;
  }

  return data as T;
}

