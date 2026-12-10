import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null, unreadNotifications: 0 });
    }
    const unreadNotifications = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });
    return NextResponse.json({ user, unreadNotifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
