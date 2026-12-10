/**
 * Centralised, typed access to runtime environment flags.
 *
 * Reading `process.env` in one place keeps deployment behaviour (serverless
 * detection, demo mode, secrets) consistent across the database bootstrap,
 * storage layer and authentication code.
 */

import { randomBytes } from "crypto";

const MIN_SECRET_LENGTH = 32;

/** Development-only signing key. Never used when NODE_ENV is "production". */
const DEV_ONLY_AUTH_SECRET = "dev-only-insecure-secret-do-not-use-in-production-0000";

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** True on read-only serverless platforms (Vercel, AWS Lambda). */
export function isServerless(): boolean {
  return Boolean(
    process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
}

/**
 * Demo mode enables one-click persona sign-in, simulated email tokens and the
 * demo data seed. It is on unless explicitly disabled with
 * `NEXT_PUBLIC_DEMO_MODE="false"`, so the hackathon demo works zero-config.
 */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

/** Whether session cookies must carry the `Secure` attribute. */
export function shouldUseSecureCookies(): boolean {
  return isProduction() || isServerless() || process.env.COOKIE_SECURE === "true";
}

/** Random per-process key for demo deployments that did not configure AUTH_SECRET. */
let ephemeralDemoSecret: string | null = null;

/**
 * Returns the HMAC key used to sign session cookies.
 *
 * - `AUTH_SECRET` must be at least 32 characters when set.
 * - In production without demo mode, a missing secret is a fatal
 *   misconfiguration (fail closed).
 * - Production demo deployments without a secret sign with a random key
 *   generated once per server instance (logged as a warning). The source-code
 *   development key is never used in production, so session cookies cannot be
 *   forged from the public repository. Sessions do not survive cold starts;
 *   set AUTH_SECRET for stable sessions.
 * - Local development falls back to a fixed development-only key.
 */
export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) {
    if (configured.length < MIN_SECRET_LENGTH) {
      throw new Error(`AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`);
    }
    return configured;
  }

  if (isProduction() && !isDemoMode()) {
    throw new Error(
      "AUTH_SECRET is required in production. Generate one with `openssl rand -base64 48`."
    );
  }

  if (isProduction()) {
    if (!ephemeralDemoSecret) {
      ephemeralDemoSecret = randomBytes(48).toString("base64url");
      console.warn(
        "[security] AUTH_SECRET is not set; using a random per-instance signing key. Set AUTH_SECRET for stable sessions."
      );
    }
    return ephemeralDemoSecret;
  }
  return DEV_ONLY_AUTH_SECRET;
}
