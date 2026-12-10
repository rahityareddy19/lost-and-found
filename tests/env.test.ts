import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  getAuthSecret,
  isDemoMode,
  isProduction,
  isServerless,
  shouldUseSecureCookies,
} from "../src/lib/env";
import { withEnv } from "./helpers/env";

const STRONG_SECRET = "a".repeat(48);
const SERVERLESS_UNSET = {
  VERCEL: undefined,
  VERCEL_ENV: undefined,
  AWS_LAMBDA_FUNCTION_NAME: undefined,
};

describe("isDemoMode", () => {
  test("is on by default", () => {
    withEnv({ NEXT_PUBLIC_DEMO_MODE: undefined }, () => assert.equal(isDemoMode(), true));
  });

  test('is on for "true"', () => {
    withEnv({ NEXT_PUBLIC_DEMO_MODE: "true" }, () => assert.equal(isDemoMode(), true));
  });

  test('is off only for the explicit string "false"', () => {
    withEnv({ NEXT_PUBLIC_DEMO_MODE: "false" }, () => assert.equal(isDemoMode(), false));
  });
});

describe("deployment detection", () => {
  test("isProduction follows NODE_ENV", () => {
    withEnv({ NODE_ENV: "production" }, () => assert.equal(isProduction(), true));
    withEnv({ NODE_ENV: "development" }, () => assert.equal(isProduction(), false));
  });

  test("isServerless detects Vercel and AWS Lambda", () => {
    withEnv(SERVERLESS_UNSET, () => assert.equal(isServerless(), false));
    withEnv({ ...SERVERLESS_UNSET, VERCEL: "1" }, () => assert.equal(isServerless(), true));
    withEnv({ ...SERVERLESS_UNSET, AWS_LAMBDA_FUNCTION_NAME: "fn" }, () =>
      assert.equal(isServerless(), true)
    );
  });

  test("secure cookies are required in production, serverless or when forced", () => {
    const local = { ...SERVERLESS_UNSET, NODE_ENV: "development", COOKIE_SECURE: undefined };
    withEnv(local, () => assert.equal(shouldUseSecureCookies(), false));
    withEnv({ ...local, NODE_ENV: "production" }, () =>
      assert.equal(shouldUseSecureCookies(), true)
    );
    withEnv({ ...local, VERCEL: "1" }, () => assert.equal(shouldUseSecureCookies(), true));
    withEnv({ ...local, COOKIE_SECURE: "true" }, () =>
      assert.equal(shouldUseSecureCookies(), true)
    );
  });
});

describe("getAuthSecret", () => {
  test("returns the configured secret (trimmed)", () => {
    withEnv({ AUTH_SECRET: `  ${STRONG_SECRET}  ` }, () => {
      assert.equal(getAuthSecret(), STRONG_SECRET);
    });
  });

  test("rejects secrets shorter than 32 characters", () => {
    withEnv({ AUTH_SECRET: "too-short-secret" }, () => {
      assert.throws(() => getAuthSecret(), /at least 32 characters/);
    });
  });

  test("fails closed in production when no secret is set and demo mode is off", () => {
    withEnv(
      { AUTH_SECRET: undefined, NODE_ENV: "production", NEXT_PUBLIC_DEMO_MODE: "false" },
      () => {
        assert.throws(() => getAuthSecret(), /AUTH_SECRET is required in production/);
      }
    );
  });

  test("treats a whitespace-only secret as missing", () => {
    withEnv({ AUTH_SECRET: "   ", NODE_ENV: "production", NEXT_PUBLIC_DEMO_MODE: "false" }, () => {
      assert.throws(() => getAuthSecret(), /AUTH_SECRET is required/);
    });
  });

  test("falls back to a development key outside production", () => {
    withEnv({ AUTH_SECRET: undefined, NODE_ENV: "development" }, () => {
      const secret = getAuthSecret();
      assert.ok(secret.length >= 32);
    });
  });

  test("demo deployments without a secret use a random per-instance key, never the dev key", (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    const devKey = withEnv({ AUTH_SECRET: undefined, NODE_ENV: "development" }, () =>
      getAuthSecret()
    );
    withEnv(
      { AUTH_SECRET: undefined, NODE_ENV: "production", NEXT_PUBLIC_DEMO_MODE: "true" },
      () => {
        const first = getAuthSecret();
        const second = getAuthSecret();
        assert.equal(first, second, "key is stable within one server instance");
        assert.ok(first.length >= 32);
        assert.notEqual(first, devKey, "the public development key is never used in production");
      }
    );
    assert.equal(warn.mock.callCount(), 1, "the missing-secret warning is logged exactly once");
  });
});
