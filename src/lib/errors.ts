/**
 * Typed HTTP errors. Route handlers throw these and `handleApiError` maps them
 * to JSON responses, so every route reports failures in one consistent shape.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly headers: Record<string, string>;

  constructor(status: number, message: string, headers: Record<string, string> = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.headers = headers;
  }
}

/** 401/403 raised by the authentication helpers in `src/lib/auth.ts`. */
export class AuthError extends HttpError {
  constructor(message: string, status = 401) {
    super(status, message);
    this.name = "AuthError";
  }
}

export const badRequest = (message: string): HttpError => new HttpError(400, message);

export const forbidden = (message = "You do not have access to this resource."): HttpError =>
  new HttpError(403, message);

export const notFound = (message = "Resource not found."): HttpError => new HttpError(404, message);

export const conflict = (message: string): HttpError => new HttpError(409, message);

export const tooManyRequests = (retryAfterSeconds: number, message?: string): HttpError =>
  new HttpError(429, message ?? `Too many requests. Try again in ${retryAfterSeconds}s.`, {
    "Retry-After": String(retryAfterSeconds),
  });
