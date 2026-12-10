import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS } from "../_lib/session-user";

/**
 * GET /api/auth/me: the signed-in user's profile and unread notification
 * count, or `{ user: null }` for anonymous visitors. Never cached.
 */
export const GET = withApiHandler(async () => {
  // Read the session (a request-time API) first so this handler is never prerendered.
  const user = await getCurrentUser();
  await ensureSeeded();
  if (!user) {
    return NextResponse.json({ user: null, unreadNotifications: 0 }, { headers: NO_STORE_HEADERS });
  }

  const unreadNotifications = await prisma.notification.count({
    where: { userId: user.id, isRead: false },
  });
  return NextResponse.json({ user, unreadNotifications }, { headers: NO_STORE_HEADERS });
});

/** DELETE /api/auth/me: signs the current session out (alias of POST /api/auth/logout). */
export const DELETE = withApiHandler(async () => {
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
});
