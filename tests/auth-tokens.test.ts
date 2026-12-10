import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  PASSWORD_RESET_TTL_MS,
  createOneTimeToken,
  hashOneTimeToken,
} from "../src/lib/auth-tokens";

describe("one-time tokens", () => {
  test("carry 256 bits of URL-safe randomness", () => {
    const { token } = createOneTimeToken();
    assert.match(token, /^[0-9a-f]{64}$/);
  });

  test("store only a SHA-256 digest that differs from the raw token", () => {
    const { token, tokenHash } = createOneTimeToken();
    assert.match(tokenHash, /^[0-9a-f]{64}$/);
    assert.notEqual(tokenHash, token);
    assert.equal(hashOneTimeToken(token), tokenHash, "lookup re-derives the stored digest");
  });

  test("hashing is deterministic and matches a known SHA-256 vector", () => {
    assert.equal(
      hashOneTimeToken("abc"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  test("never repeat", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => createOneTimeToken().token));
    assert.equal(tokens.size, 100);
  });

  test("password reset links expire after 30 minutes", () => {
    assert.equal(PASSWORD_RESET_TTL_MS, 30 * 60 * 1000);
  });
});
