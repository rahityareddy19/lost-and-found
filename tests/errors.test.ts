import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  AuthError,
  HttpError,
  badRequest,
  conflict,
  forbidden,
  notFound,
  tooManyRequests,
} from "../src/lib/errors";

describe("HttpError", () => {
  test("carries status, message and headers and is a real Error", () => {
    const err = new HttpError(418, "teapot", { "X-Test": "1" });
    assert.ok(err instanceof Error);
    assert.equal(err.name, "HttpError");
    assert.equal(err.status, 418);
    assert.equal(err.message, "teapot");
    assert.deepEqual(err.headers, { "X-Test": "1" });
  });

  test("defaults to no extra headers", () => {
    assert.deepEqual(new HttpError(500, "boom").headers, {});
  });
});

describe("AuthError", () => {
  test("defaults to 401 and is an HttpError", () => {
    const err = new AuthError("Authentication required");
    assert.ok(err instanceof HttpError);
    assert.equal(err.name, "AuthError");
    assert.equal(err.status, 401);
  });

  test("accepts an explicit 403 status", () => {
    assert.equal(new AuthError("Admins only", 403).status, 403);
  });
});

describe("error factories", () => {
  test("map to the expected HTTP status codes", () => {
    assert.equal(badRequest("bad").status, 400);
    assert.equal(forbidden().status, 403);
    assert.equal(notFound().status, 404);
    assert.equal(conflict("dupe").status, 409);
  });

  test("provide safe default messages", () => {
    assert.equal(forbidden().message, "You do not have access to this resource.");
    assert.equal(notFound().message, "Resource not found.");
    assert.equal(notFound("Report not found.").message, "Report not found.");
  });

  test("tooManyRequests sets a Retry-After header in seconds", () => {
    const err = tooManyRequests(42);
    assert.equal(err.status, 429);
    assert.equal(err.headers["Retry-After"], "42");
    assert.match(err.message, /42s/);
  });

  test("tooManyRequests keeps a custom message", () => {
    assert.equal(tooManyRequests(5, "Slow down").message, "Slow down");
  });
});
