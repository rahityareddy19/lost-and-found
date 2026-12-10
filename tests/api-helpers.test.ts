import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  AuthError,
  HttpError,
  enforceRateLimit,
  getClientIp,
  handleApiError,
  parseJsonBody,
  parseSearchParams,
  withApiHandler,
} from "../src/lib/api-helpers";
import { RATE_LIMITS } from "../src/lib/constants";

const API_URL = "http://localhost/api/test";

function jsonRequest(body: string): Request {
  return new Request(API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

async function readError(res: Response): Promise<{ error: string; errorId?: string }> {
  return (await res.json()) as { error: string; errorId?: string };
}

describe("handleApiError", () => {
  test("keeps status, message and headers of an HttpError", async () => {
    const res = handleApiError(new HttpError(429, "Slow down", { "Retry-After": "30" }));
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("Retry-After"), "30");
    assert.deepEqual(await readError(res), { error: "Slow down" });
  });

  test("maps AuthError to its 401/403 status", async () => {
    const res = handleApiError(new AuthError("Administrator access required", 403));
    assert.equal(res.status, 403);
    assert.equal((await readError(res)).error, "Administrator access required");
  });

  test("maps a ZodError to 400 with the first validation message", async () => {
    const parsed = z.object({ title: z.string().min(3, "Title too short") }).safeParse({
      title: "a",
    });
    assert.equal(parsed.success, false);
    const res = handleApiError(parsed.error);
    assert.equal(res.status, 400);
    assert.equal((await readError(res)).error, "Title too short");
  });

  test("hides internal details of unexpected errors behind a generic 500", async (t) => {
    const logged = t.mock.method(console, "error", () => {});
    const secret = "SQLITE_CONSTRAINT: UNIQUE failed on User.passwordHash";
    const res = handleApiError(new Error(secret));

    assert.equal(res.status, 500);
    const body = await readError(res);
    assert.equal(body.error, "Something went wrong. Please try again.");
    assert.ok(body.errorId, "a correlation id is returned for support");
    assert.ok(!JSON.stringify(body).includes("SQLITE"), "internal message must not leak");

    assert.equal(logged.mock.callCount(), 1, "the real error is logged server-side");
    assert.ok(String(logged.mock.calls[0]?.arguments[0]).includes(body.errorId!));
  });

  test("treats thrown non-Error values as unexpected", async (t) => {
    t.mock.method(console, "error", () => {});
    const res = handleApiError("plain string");
    assert.equal(res.status, 500);
  });
});

describe("withApiHandler", () => {
  test("passes successful responses through untouched", async () => {
    const handler = withApiHandler(async () => Response.json({ ok: true }, { status: 201 }));
    const res = await handler(new Request(API_URL), undefined);
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });
  });

  test("converts thrown HttpErrors into JSON responses", async () => {
    const handler = withApiHandler(async () => {
      throw new HttpError(404, "Report not found.");
    });
    const res = await handler(new Request(API_URL), undefined);
    assert.equal(res.status, 404);
    assert.equal((await readError(res)).error, "Report not found.");
  });

  test("converts unexpected throws into a generic 500", async (t) => {
    t.mock.method(console, "error", () => {});
    const handler = withApiHandler(async () => {
      throw new TypeError("Cannot read properties of undefined");
    });
    const res = await handler(new Request(API_URL), undefined);
    assert.equal(res.status, 500);
    assert.ok(!(await readError(res)).error.includes("undefined"));
  });

  test("forwards the route context to the handler", async () => {
    const handler = withApiHandler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
      const { id } = await ctx.params;
      return Response.json({ id });
    });
    const res = await handler(new Request(API_URL), { params: Promise.resolve({ id: "abc" }) });
    assert.deepEqual(await res.json(), { id: "abc" });
  });
});

describe("parseJsonBody", () => {
  const schema = z.object({ body: z.string().min(1, "Message cannot be empty") });

  test("returns parsed data for a valid body", async () => {
    const data = await parseJsonBody(jsonRequest(JSON.stringify({ body: "hello" })), schema);
    assert.deepEqual(data, { body: "hello" });
  });

  test("rejects malformed JSON with a 400", async () => {
    await assert.rejects(parseJsonBody(jsonRequest("{not json"), schema), (err: unknown) => {
      assert.ok(err instanceof HttpError);
      assert.equal(err.status, 400);
      assert.equal(err.message, "Request body must be valid JSON.");
      return true;
    });
  });

  test("rejects schema violations with a 400 and the first issue message", async () => {
    await assert.rejects(
      parseJsonBody(jsonRequest(JSON.stringify({ body: "" })), schema),
      (err: unknown) => {
        assert.ok(err instanceof HttpError);
        assert.equal(err.status, 400);
        assert.equal(err.message, "Message cannot be empty");
        return true;
      }
    );
  });

  test("rejects an empty body", async () => {
    await assert.rejects(parseJsonBody(jsonRequest(""), schema), { status: 400 });
  });
});

describe("parseSearchParams", () => {
  const schema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    q: z.string().max(10).optional(),
  });

  test("parses and coerces query parameters", () => {
    const data = parseSearchParams(new Request(`${API_URL}?page=3&q=wallet`), schema);
    assert.deepEqual(data, { page: 3, q: "wallet" });
  });

  test("applies schema defaults when parameters are absent", () => {
    assert.deepEqual(parseSearchParams(new Request(API_URL), schema), { page: 1 });
  });

  test("throws a 400 HttpError for invalid parameters", () => {
    assert.throws(
      () => parseSearchParams(new Request(`${API_URL}?page=0`), schema),
      (err: unknown) => err instanceof HttpError && err.status === 400
    );
  });
});

describe("getClientIp", () => {
  const withHeaders = (headers: Record<string, string>) => new Request(API_URL, { headers });

  test("uses the first hop of x-forwarded-for", () => {
    assert.equal(
      getClientIp(withHeaders({ "x-forwarded-for": "203.0.113.7, 10.0.0.1, 10.0.0.2" })),
      "203.0.113.7"
    );
  });

  test("falls back to x-real-ip", () => {
    assert.equal(getClientIp(withHeaders({ "x-real-ip": "198.51.100.4" })), "198.51.100.4");
  });

  test("ignores a blank x-forwarded-for header", () => {
    assert.equal(
      getClientIp(withHeaders({ "x-forwarded-for": "  ", "x-real-ip": "198.51.100.4" })),
      "198.51.100.4"
    );
  });

  test('returns "unknown" when no proxy headers are present', () => {
    assert.equal(getClientIp(withHeaders({})), "unknown");
  });
});

describe("enforceRateLimit", () => {
  test("allows requests within the named budget", () => {
    const subject = randomUUID();
    for (let i = 0; i < RATE_LIMITS.verification.limit; i++) {
      assert.doesNotThrow(() => enforceRateLimit("verification", subject));
    }
  });

  test("throws a 429 with Retry-After once the budget is exhausted", () => {
    const subject = randomUUID();
    for (let i = 0; i < RATE_LIMITS.verification.limit; i++) {
      enforceRateLimit("verification", subject);
    }
    assert.throws(
      () => enforceRateLimit("verification", subject, "Too many verification attempts."),
      (err: unknown) => {
        assert.ok(err instanceof HttpError);
        assert.equal(err.status, 429);
        assert.equal(err.message, "Too many verification attempts.");
        const retryAfter = Number(err.headers["Retry-After"]);
        assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1);
        assert.ok(retryAfter <= RATE_LIMITS.verification.windowMs / 1000);
        return true;
      }
    );
  });

  test("budgets are isolated per subject and per operation", () => {
    const subject = randomUUID();
    for (let i = 0; i < RATE_LIMITS.verification.limit; i++) {
      enforceRateLimit("verification", subject);
    }
    assert.throws(() => enforceRateLimit("verification", subject));
    assert.doesNotThrow(() => enforceRateLimit("verification", randomUUID()));
    assert.doesNotThrow(() => enforceRateLimit("message", subject));
  });
});
