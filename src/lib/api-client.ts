/**
 * Typed browser-side fetch wrapper for the app's JSON API.
 *
 * Every page used to repeat `fetch → res.ok check → res.json()` and often
 * swallowed failures. `apiFetch` centralises that: it serialises JSON bodies,
 * disables caching for authenticated data and throws `ApiClientError` with the
 * server's safe error message so callers can surface it (e.g. via toast).
 */
export class ApiClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

type ApiFetchInit = Omit<RequestInit, "body"> & {
  /** Plain object serialised as the JSON request body. */
  json?: unknown;
  body?: BodyInit;
};

export async function apiFetch<T>(url: string, init: ApiFetchInit = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const requestHeaders = new Headers(headers);
  let body = init.body;
  if (json !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  const res = await fetch(url, {
    cache: "no-store",
    ...rest,
    headers: requestHeaders,
    body,
  });

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed (${res.status})`;
    throw new ApiClientError(res.status, message);
  }
  return data as T;
}

/** Extracts a user-facing message from any thrown value. */
export function getErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof TypeError) return "Network error. Check your connection and try again.";
  return fallback;
}
