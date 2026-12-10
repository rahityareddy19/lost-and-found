import crypto from "crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError } from "@/lib/errors";
import { getAuthSecret, shouldUseSecureCookies } from "@/lib/env";
import { ROLE_VALUES, type Role } from "@/lib/constants";
import { isStaff } from "@/lib/policy";

export { AuthError } from "@/lib/errors";

const SESSION_COOKIE_NAME = "lfd_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
/** bcrypt work factor (OWASP minimum is 10; 12 balances security and latency). */
const BCRYPT_COST = 12;

const sessionPayloadSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email(),
  role: z.enum(ROLE_VALUES),
  exp: z.number().int().positive(),
});

export type SessionPayload = z.infer<typeof sessionPayloadSchema>;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Lazily computed hash used to equalise login timing when an email is unknown. */
let timingEqualizerHash: Promise<string> | null = null;

/**
 * Compares against a dummy hash so "unknown email" and "wrong password"
 * responses take the same time, preventing account enumeration by timing.
 */
export async function burnPasswordCheck(password: string): Promise<false> {
  timingEqualizerHash ??= bcrypt.hash("timing-equalizer-not-a-real-password", BCRYPT_COST);
  await bcrypt.compare(password, await timingEqualizerHash);
  return false;
}

function sign(encoded: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(encoded).digest("base64url");
}

/** Creates an HMAC-SHA256 signed, base64url session token with a 7-day expiry. */
export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

/**
 * Verifies signature (constant-time), schema and expiry of a session token.
 * Returns null for any tampered, malformed or expired token.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(sign(encoded));
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = sessionPayloadSchema.safeParse(
      JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"))
    );
    if (!decoded.success) return null;
    if (decoded.data.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.data;
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: {
  userId: string;
  email: string;
  role: string;
}): Promise<void> {
  const role = ROLE_VALUES.includes(payload.role as Role) ? (payload.role as Role) : "STUDENT";
  const token = signSessionToken({ ...payload, role });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

const currentUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  emailVerified: true,
  isSuspended: true,
  isDemo: true,
  institutionId: true,
  institution: {
    select: { id: true, name: true, slug: true, securityOffice: true },
  },
  createdAt: true,
} as const;

/**
 * Resolves the signed-in user from the session cookie. The role is always
 * re-read from the database, so demotions and suspensions apply immediately.
 * Wrapped in React `cache` to dedupe lookups within a single request.
 */
export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: currentUserSelect,
  });
  if (!user || user.isSuspended) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Returns the signed-in user or throws a 401 `AuthError`. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

/** Returns the signed-in staff/admin user or throws 401/403. */
export async function requireStaffOrAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isStaff(user)) {
    throw new AuthError("Staff or administrator access required", 403);
  }
  return user;
}

/** Returns the signed-in administrator or throws 401/403. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new AuthError("Administrator access required", 403);
  }
  return user;
}
