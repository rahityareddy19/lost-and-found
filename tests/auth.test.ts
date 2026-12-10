import { describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { signSessionToken, verifySessionToken } from "../src/lib/auth";
import { getAuthSecret } from "../src/lib/env";
import { withEnv } from "./helpers/env";
import { DAY_MS, freezeClock } from "./helpers/clock";

const SESSION = { userId: "user_1", email: "ada@campus.edu", role: "STUDENT" } as const;
const TEST_SECRET = "test-secret-for-session-signing-0123456789";
const OTHER_SECRET = "another-secret-for-session-signing-9876543210";

/** Signs an arbitrary payload exactly like `signSessionToken`, bypassing its typing. */
function forgeToken(payload: unknown, secret = getAuthSecret()): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function decodePayload(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split(".")[0]!, "base64url").toString("utf8"));
}

describe("session tokens", () => {
  test("round-trip a signed payload", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const verified = verifySessionToken(signSessionToken(SESSION));
      assert.ok(verified);
      assert.equal(verified.userId, SESSION.userId);
      assert.equal(verified.email, SESSION.email);
      assert.equal(verified.role, SESSION.role);
    });
  });

  test("expire seven days after issue", (t) => {
    const issuedAt = Date.UTC(2026, 11, 1);
    freezeClock(t, issuedAt);
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const exp = decodePayload(signSessionToken(SESSION)).exp;
      assert.equal(exp, issuedAt / 1000 + 7 * 24 * 60 * 60);
    });
  });

  test("are rejected once expired", (t) => {
    const setNow = freezeClock(t, Date.UTC(2026, 11, 1));
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const token = signSessionToken(SESSION);
      setNow(Date.UTC(2026, 11, 1) + 6 * DAY_MS);
      assert.ok(verifySessionToken(token), "still valid after six days");
      setNow(Date.UTC(2026, 11, 1) + 7 * DAY_MS + 1000);
      assert.equal(verifySessionToken(token), null);
    });
  });

  test("reject a tampered payload (privilege escalation attempt)", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const [, signature] = signSessionToken(SESSION).split(".");
      const escalated = Buffer.from(
        JSON.stringify({ ...decodePayload(signSessionToken(SESSION)), role: "ADMIN" })
      ).toString("base64url");
      assert.equal(verifySessionToken(`${escalated}.${signature}`), null);
    });
  });

  test("reject a tampered or truncated signature", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const token = signSessionToken(SESSION);
      const [encoded, signature] = token.split(".");
      const flipped = `${signature!.slice(0, -1)}${signature!.endsWith("A") ? "B" : "A"}`;
      assert.equal(verifySessionToken(`${encoded}.${flipped}`), null);
      assert.equal(verifySessionToken(`${encoded}.${signature!.slice(0, 10)}`), null);
      assert.equal(verifySessionToken(`${encoded}.`), null);
    });
  });

  test("reject tokens signed with a different secret", () => {
    const token = withEnv({ AUTH_SECRET: OTHER_SECRET }, () => signSessionToken(SESSION));
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      assert.equal(verifySessionToken(token), null);
    });
  });

  test("reject malformed tokens", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      for (const token of ["", "abc", "a.b.c", ".", "..", "not-base64.sig"]) {
        assert.equal(verifySessionToken(token), null, `expected ${JSON.stringify(token)} rejected`);
      }
    });
  });

  test("reject correctly signed payloads that violate the schema", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const invalidPayloads = [
        { ...SESSION, role: "SUPERUSER", exp },
        { ...SESSION, email: "not-an-email", exp },
        { ...SESSION, userId: "", exp },
        { ...SESSION },
        { ...SESSION, exp: "never" },
      ];
      for (const payload of invalidPayloads) {
        assert.equal(verifySessionToken(forgeToken(payload)), null, JSON.stringify(payload));
      }
      assert.ok(verifySessionToken(forgeToken({ ...SESSION, exp })), "control case is valid");
    });
  });

  test("reject a correctly signed body that is not JSON", () => {
    withEnv({ AUTH_SECRET: TEST_SECRET }, () => {
      const encoded = Buffer.from("not json").toString("base64url");
      const signature = crypto
        .createHmac("sha256", TEST_SECRET)
        .update(encoded)
        .digest("base64url");
      assert.equal(verifySessionToken(`${encoded}.${signature}`), null);
    });
  });
});
