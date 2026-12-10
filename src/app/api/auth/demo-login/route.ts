import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { DEMO_PERSONA_EMAILS } from "@/lib/constants";
import { isDemoMode } from "@/lib/env";
import { forbidden, notFound } from "@/lib/errors";
import { demoLoginSchema } from "@/lib/validation";
import { ensureSeeded } from "@/lib/seed";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS, sessionUserSelect, toSessionUser } from "../_lib/session-user";

/**
 * POST /api/auth/demo-login: one-click sign-in as a seeded demo persona.
 * Returns 404 unless demo mode is on, and only ever signs into accounts
 * flagged `isDemo`, so it can never be used to reach a real user.
 */
export const POST = withApiHandler(async (req) => {
  if (!isDemoMode()) throw notFound();
  enforceRateLimit("demoLogin", getClientIp(req));
  const { persona } = await parseJsonBody(req, demoLoginSchema);
  await ensureSeeded();

  const user = await prisma.user.findUnique({
    where: { email: DEMO_PERSONA_EMAILS[persona] },
    select: { ...sessionUserSelect, isSuspended: true },
  });
  if (!user?.isDemo) throw notFound("Demo user unavailable.");
  if (user.isSuspended) throw forbidden("This demo persona has been suspended by campus staff.");

  await setSessionCookie({ userId: user.id, email: user.email, role: user.role });
  return NextResponse.json({ user: toSessionUser(user) }, { headers: NO_STORE_HEADERS });
});
