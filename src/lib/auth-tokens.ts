import crypto from "crypto";

/**
 * One-time tokens for email verification and password reset links.
 *
 * Tokens carry 256 bits of entropy and only their SHA-256 digest is stored,
 * so a database leak never exposes a usable link. A fast hash (rather than
 * bcrypt) is appropriate here because the input is random, not a
 * human-chosen password, and it keeps the lookup a single indexed query.
 */

/** Bytes of randomness per token (256 bits). */
const ONE_TIME_TOKEN_BYTES = 32;

/** How long a password reset link stays valid. */
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

export interface OneTimeToken {
  /** Raw token, delivered to the user (email link) and never persisted. */
  token: string;
  /** SHA-256 hex digest, the only form written to the database. */
  tokenHash: string;
}

/** Returns the SHA-256 hex digest used to store and look up a token. */
export function hashOneTimeToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/** Generates a URL-safe random token together with its storage digest. */
export function createOneTimeToken(): OneTimeToken {
  const token = crypto.randomBytes(ONE_TIME_TOKEN_BYTES).toString("hex");
  return { token, tokenHash: hashOneTimeToken(token) };
}
