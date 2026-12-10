import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, burnPasswordCheck, setSessionCookie, verifyPassword } from "@/lib/auth";
import { isDemoMode } from "@/lib/env";
import { loginSchema } from "@/lib/validation";
import { ensureSeeded } from "@/lib/seed";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS, sessionUserSelect, toSessionUser } from "../_lib/session-user";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const TOO_MANY_ATTEMPTS_MESSAGE = "Too many sign-in attempts. Please wait and try again.";
const SUSPENDED_MESSAGE = "This account has been suspended by campus safety staff.";

/**
 * POST /api/auth/login: email + password sign-in.
 *
 * Budgets apply per IP and per email. Unknown emails still run a bcrypt
 * comparison and share one generic error with wrong passwords, so neither
 * timing nor wording reveals which accounts exist; suspension is disclosed
 * only after the correct password is supplied. Demo personas are refused
 * outside demo mode.
 */
export const POST = withApiHandler(async (req) => {
  enforceRateLimit("loginIp", getClientIp(req), TOO_MANY_ATTEMPTS_MESSAGE);
  const { email, password } = await parseJsonBody(req, loginSchema);
  enforceRateLimit("login", email, TOO_MANY_ATTEMPTS_MESSAGE);
  await ensureSeeded();

  const found = await prisma.user.findUnique({
    where: { email },
    select: { ...sessionUserSelect, passwordHash: true, isSuspended: true },
  });
  // Demo personas have published passwords (and ship in the bundled template
  // database), so they can only sign in while demo mode is on.
  const user = found && (!found.isDemo || isDemoMode()) ? found : null;
  const passwordValid = user
    ? await verifyPassword(password, user.passwordHash)
    : await burnPasswordCheck(password);

  if (!user || !passwordValid) {
    throw new AuthError(INVALID_CREDENTIALS_MESSAGE, 401);
  }
  if (user.isSuspended) {
    throw new AuthError(SUSPENDED_MESSAGE, 403);
  }

  await setSessionCookie({ userId: user.id, email: user.email, role: user.role });
  return NextResponse.json({ user: toSessionUser(user) }, { headers: NO_STORE_HEADERS });
});
