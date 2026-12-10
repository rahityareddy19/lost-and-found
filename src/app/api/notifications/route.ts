import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { parseJsonBody, parseSearchParams, withApiHandler } from "@/lib/api-helpers";
import { notificationListQuerySchema, notificationUpdateSchema } from "@/lib/validation";
import { AGENT_NAMES, NOTIFICATION_FILTER_ALL } from "@/lib/constants";

/** Most recent notifications returned per request. */
const NOTIFICATION_LIST_LIMIT = 50;
/** Simulated email/push delivery events shown alongside the feed. */
const SIMULATED_EVENT_LIMIT = 8;

/** The caller's notification feed, optionally filtered by type and unread state. */
export const GET = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  const { type, unread } = parseSearchParams(req, notificationListQuerySchema);

  const where: Prisma.NotificationWhereInput = {
    userId: user.id,
    ...(type !== NOTIFICATION_FILTER_ALL ? { type } : {}),
    ...(unread ? { isRead: false } : {}),
  };

  const [notifications, unreadCount, simulatedEvents] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: NOTIFICATION_LIST_LIMIT,
    }),
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    prisma.auditLog.findMany({
      where: { actorId: user.id, agentName: AGENT_NAMES.NOTIFICATION },
      orderBy: { createdAt: "desc" },
      take: SIMULATED_EVENT_LIMIT,
      select: { id: true, action: true, summary: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount, simulatedEvents });
});

/** Marks one of the caller's notifications (or all of them) as read. */
export const PATCH = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  const body = await parseJsonBody(req, notificationUpdateSchema);

  // Always scoped to the caller, so one user can never mark another's notifications.
  const { count } = await prisma.notification.updateMany({
    where: "id" in body ? { id: body.id, userId: user.id } : { userId: user.id, isRead: false },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true, updated: count });
});
