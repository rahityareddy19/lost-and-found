import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { createOneTimeToken } from "@/lib/auth-tokens";
import { AGENT_NAMES, ROLES } from "@/lib/constants";
import { isDemoMode } from "@/lib/env";
import { badRequest, conflict } from "@/lib/errors";
import { signupSchema } from "@/lib/validation";
import { ensureSeeded } from "@/lib/seed";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { recordAgentLog } from "@/lib/agents/workflow";
import { NO_STORE_HEADERS } from "../_lib/session-user";

const HTTP_CREATED = 201;
/** Prisma error code for a unique-constraint violation. */
const PRISMA_UNIQUE_VIOLATION = "P2002";
const USER_REGISTERED_ACTION = "USER_REGISTERED";
const USER_ENTITY_TYPE = "User";
const DUPLICATE_ACCOUNT_MESSAGE = "An account with this email already exists.";

const DEMO_SIGNUP_MESSAGE =
  "Account created! Email delivery is simulated in demo mode, so confirm your email on the next screen.";
const SIGNUP_MESSAGE = "Account created! Check your campus email for a verification link.";

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === PRISMA_UNIQUE_VIOLATION
  );
}

/**
 * POST /api/auth/signup: creates a student account and signs it in.
 *
 * Only the SHA-256 digest of the email verification token is stored. The raw
 * token is returned to the browser solely in demo mode, where email delivery
 * is simulated; otherwise it would be sent by email.
 */
export const POST = withApiHandler(async (req) => {
  enforceRateLimit(
    "signup",
    getClientIp(req),
    "Too many sign-up attempts. Please try again later."
  );
  const { name, email, password, institutionId, phone } = await parseJsonBody(req, signupSchema);
  await ensureSeeded();

  const [existing, institution] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.institution.findUnique({ where: { id: institutionId }, select: { name: true } }),
  ]);
  if (existing) throw conflict(DUPLICATE_ACCOUNT_MESSAGE);
  if (!institution) throw badRequest("Selected campus institution was not found.");

  const verification = createOneTimeToken();
  const user = await prisma.user
    .create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        institutionId,
        phone: phone || null,
        role: ROLES.STUDENT,
        emailVerified: false,
        verificationToken: verification.tokenHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        institutionId: true,
      },
    })
    .catch((err: unknown) => {
      // Two concurrent sign-ups for the same email: the loser gets a clean 409.
      if (isUniqueViolation(err)) throw conflict(DUPLICATE_ACCOUNT_MESSAGE);
      throw err;
    });

  await setSessionCookie({ userId: user.id, email: user.email, role: user.role });
  await recordAgentLog({
    actorId: user.id,
    agentName: AGENT_NAMES.USER,
    action: USER_REGISTERED_ACTION,
    entityType: USER_ENTITY_TYPE,
    entityId: user.id,
    summary: `New campus user ${user.name} registered at ${institution.name}.`,
  });

  const demoMode = isDemoMode();
  return NextResponse.json(
    {
      user,
      message: demoMode ? DEMO_SIGNUP_MESSAGE : SIGNUP_MESSAGE,
      ...(demoMode ? { verificationToken: verification.token } : {}),
    },
    { status: HTTP_CREATED, headers: NO_STORE_HEADERS }
  );
});
