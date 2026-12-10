import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, getCurrentUser } from "@/lib/auth";
import { hashOneTimeToken } from "@/lib/auth-tokens";
import { isDemoMode } from "@/lib/env";
import { badRequest } from "@/lib/errors";
import { verifyEmailSchema } from "@/lib/validation";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS } from "../_lib/session-user";

const INVALID_TOKEN_MESSAGE = "Verification token invalid or already used.";
const TOKEN_REQUIRED_MESSAGE =
  "Open the verification link from your email to confirm your address.";
const SIGN_IN_OR_TOKEN_MESSAGE = "Sign in or supply a verification token.";

function verifiedResponse(email: string): NextResponse {
  return NextResponse.json({ verified: true, email }, { headers: NO_STORE_HEADERS });
}

/** Marks the account owning `token` as verified; the token is single-use. */
async function verifyWithToken(token: string): Promise<NextResponse> {
  const tokenHash = hashOneTimeToken(token);
  const user = await prisma.user.findFirst({
    where: { verificationToken: tokenHash },
    select: { id: true, email: true },
  });
  if (!user) throw badRequest(INVALID_TOKEN_MESSAGE);

  const { count } = await prisma.user.updateMany({
    where: { id: user.id, verificationToken: tokenHash },
    data: { emailVerified: true, verificationToken: null },
  });
  if (count === 0) throw badRequest(INVALID_TOKEN_MESSAGE);
  return verifiedResponse(user.email);
}

/**
 * Demo-mode shortcut: email delivery is simulated, so the signed-in user may
 * confirm without a token. Disabled outside demo mode.
 */
async function verifyCurrentDemoUser(): Promise<NextResponse> {
  if (!isDemoMode()) throw badRequest(TOKEN_REQUIRED_MESSAGE);
  const current = await getCurrentUser();
  if (!current) throw new AuthError(SIGN_IN_OR_TOKEN_MESSAGE, 401);
  await prisma.user.update({
    where: { id: current.id },
    data: { emailVerified: true, verificationToken: null },
  });
  return verifiedResponse(current.email);
}

/** POST /api/auth/verify-email: `{ token? }` confirms a campus email address. */
export const POST = withApiHandler(async (req) => {
  enforceRateLimit(
    "emailVerify",
    getClientIp(req),
    "Too many verification attempts. Please try again later."
  );
  const { token } = await parseJsonBody(req, verifyEmailSchema);
  return token ? verifyWithToken(token) : verifyCurrentDemoUser();
});
