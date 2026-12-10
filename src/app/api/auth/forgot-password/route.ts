import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { PASSWORD_RESET_TTL_MS, createOneTimeToken, hashOneTimeToken } from "@/lib/auth-tokens";
import { isDemoMode } from "@/lib/env";
import { badRequest } from "@/lib/errors";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validation";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS } from "../_lib/session-user";

/** Same wording whether or not the account exists, to prevent enumeration. */
const RESET_REQUESTED_MESSAGE =
  "If an account exists for that email, a password reset link has been sent.";
const RESET_COMPLETE_MESSAGE = "Password updated! You can now sign in.";
const INVALID_TOKEN_MESSAGE = "Reset token is invalid or expired.";
const TOO_MANY_REQUESTS_MESSAGE = "Too many password reset attempts. Please try again later.";

/** Either step of the flow; the presence of `newPassword` selects the step. */
const passwordResetBodySchema = z.record(z.string(), z.unknown());

/**
 * Step 1: issue a reset token. The response is identical for unknown emails.
 * The raw token is only echoed for seeded demo personas in demo mode (their
 * passwords are public anyway); real accounts receive it by email only.
 */
async function requestReset(email: string): Promise<NextResponse> {
  const { token, tokenHash } = createOneTimeToken();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isDemo: true },
  });

  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: tokenHash,
        resetTokenExpiry: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });
  }

  const revealToken = Boolean(user?.isDemo) && isDemoMode();
  return NextResponse.json(
    { message: RESET_REQUESTED_MESSAGE, demoResetToken: revealToken ? token : null },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * Step 2: redeem a token. Lookup is by digest and expiry, and the update is
 * conditional on the same digest so a token can only ever be used once.
 */
async function applyReset(token: string, newPassword: string): Promise<NextResponse> {
  const tokenHash = hashOneTimeToken(token);
  const user = await prisma.user.findFirst({
    where: { resetToken: tokenHash, resetTokenExpiry: { gt: new Date() } },
    select: { id: true },
  });
  if (!user) throw badRequest(INVALID_TOKEN_MESSAGE);

  const passwordHash = await hashPassword(newPassword);
  const { count } = await prisma.user.updateMany({
    where: { id: user.id, resetToken: tokenHash },
    data: { passwordHash, resetToken: null, resetTokenExpiry: null },
  });
  if (count === 0) throw badRequest(INVALID_TOKEN_MESSAGE);

  return NextResponse.json({ message: RESET_COMPLETE_MESSAGE }, { headers: NO_STORE_HEADERS });
}

/**
 * POST /api/auth/forgot-password
 * - `{ email }` requests a reset link (rate limited per IP and per email).
 * - `{ token, newPassword }` applies the reset (rate limited per IP).
 */
export const POST = withApiHandler(async (req) => {
  const ip = getClientIp(req);
  enforceRateLimit("passwordReset", `ip:${ip}`, TOO_MANY_REQUESTS_MESSAGE);
  const body = await parseJsonBody(req, passwordResetBodySchema);

  if ("newPassword" in body) {
    const { token, newPassword } = resetPasswordSchema.parse(body);
    return applyReset(token, newPassword);
  }

  const { email } = forgotPasswordSchema.parse(body);
  enforceRateLimit("passwordReset", `email:${email}`, TOO_MANY_REQUESTS_MESSAGE);
  return requestReset(email);
});
