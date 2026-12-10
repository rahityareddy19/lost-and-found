/**
 * Shared response helpers for the auth route handlers. The `_lib` folder is
 * private (not routable) per the App Router colocation convention.
 */

/** Auth responses carry per-user data and must never be cached. */
export const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

/** Prisma `select` for the public profile returned after sign-in. */
export const sessionUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  emailVerified: true,
  isDemo: true,
} as const;

/** Public profile returned by login/demo-login (matches `AuthUser` in the UI). */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
  isDemo: boolean;
}

/** Copies only the public profile fields, dropping hashes and internal flags. */
export function toSessionUser(user: SessionUser): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    isDemo: user.isDemo,
  };
}
