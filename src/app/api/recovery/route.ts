import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();

    const where =
      user.role === "ADMIN" || user.role === "STAFF"
        ? {}
        : { OR: [{ ownerId: user.id }, { finderId: user.id }] };

    const [cases, safeHubs] = await Promise.all([
      prisma.recoveryCase.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true } },
          finder: { select: { id: true, name: true } },
          match: {
            include: {
              lostReport: {
                select: {
                  id: true,
                  reportCode: true,
                  title: true,
                  category: true,
                  publicAreaLabel: true,
                  images: { take: 1, select: { url: true } },
                },
              },
              foundReport: {
                select: {
                  id: true,
                  reportCode: true,
                  title: true,
                  category: true,
                  custodyLocation: true,
                  handoverPreference: true,
                  images: { take: 1, select: { url: true } },
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.campusLocation.findMany({
        where: { isSafeHub: true, isActive: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ cases, safeHubs, currentUserId: user.id });
  } catch (err) {
    return handleApiError(err);
  }
}
