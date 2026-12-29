export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiRequest<T>(
  url: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const response = await fetch(url, {
    ...rest,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(body !== undefined && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...headers,
    },
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorPayload = data as { error?: string; code?: string } | null;
    const message =
      errorPayload?.error ?? "Não foi possível concluir a operação. Tente novamente.";
    const code = errorPayload?.code;

    if (response.status === 401 && typeof window !== "undefined") {
      const pathname = window.location.pathname;
      const isLoginPage = pathname === "/login" || pathname === "/admin/login";
      const isAdminArea = pathname.startsWith("/admin") || url.startsWith("/api/admin/");

      if (!isLoginPage) {
        if (isAdminArea) {
          window.location.assign("/admin/login");
        } else {
          const next = encodeURIComponent(`${pathname}${window.location.search}`);
          window.location.assign(`/login?next=${next}`);
        }
      }
    }

    throw new ApiClientError(response.status, message, code);
  }

  return data as T;
}
