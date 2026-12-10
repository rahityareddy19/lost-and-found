import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { HttpError, badRequest, tooManyRequests } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS, type RateLimitName } from "@/lib/constants";

export { HttpError, AuthError } from "@/lib/errors";

const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

/**
 * Maps any thrown value to a safe JSON response.
 * - `HttpError` (incl. `AuthError`) keeps its status, message and headers.
 * - `ZodError` becomes a 400 with the first validation message.
 * - Anything else is logged server-side with a correlation id and returned as
 *   a generic 500, so stack traces and database details never reach clients.
 */
export function handleApiError(err: unknown): NextResponse {
  unstable_rethrow(err);
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status, headers: err.headers });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: err.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }
  const errorId = crypto.randomUUID();
  console.error(`[API Error ${errorId}]`, err);
  return NextResponse.json({ error: GENERIC_ERROR_MESSAGE, errorId }, { status: 500 });
}

/**
 * Wraps a route handler so every thrown error flows through `handleApiError`.
 * Removes the repeated try/catch boilerplate from each route file.
 */
export function withApiHandler<Ctx = unknown>(
  handler: (req: Request, ctx: Ctx) => Promise<Response>
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return handleApiError(err);
    }
  };
}

/**
 * Reads the JSON body and validates it against a zod schema.
 * Malformed JSON and schema violations both raise a 400 `HttpError`.
 */
export async function parseJsonBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw badRequest(parsed.error.issues[0]?.message ?? "Invalid request body.");
  }
  return parsed.data;
}

/** Validates URL search params (e.g. list filters) against a zod schema. */
export function parseSearchParams<T>(req: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  const parsed = schema.safeParse(params);
  if (!parsed.success) {
    throw badRequest(parsed.error.issues[0]?.message ?? "Invalid query parameters.");
  }
  return parsed.data;
}

/**
 * Best-effort client IP for rate-limit keys. Uses the first hop of
 * `x-forwarded-for` (set by Vercel and most reverse proxies).
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

/**
 * Applies a named budget from `RATE_LIMITS`; throws a 429 `HttpError` with a
 * `Retry-After` header when the caller has exhausted it.
 */
export function enforceRateLimit(name: RateLimitName, subject: string, message?: string): void {
  const { limit, windowMs } = RATE_LIMITS[name];
  const result = checkRateLimit(`${name}:${subject}`, limit, windowMs);
  if (!result.allowed) {
    throw tooManyRequests(result.retryAfterSeconds, message);
  }
}
