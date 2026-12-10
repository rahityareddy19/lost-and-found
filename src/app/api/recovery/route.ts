import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { withApiHandler } from "@/lib/api-helpers";
import { isStaff } from "@/lib/policy";

/** Upper bound on recovery cases returned per request (staff see every case). */
const RECOVERY_LIST_LIMIT = 100;

const RECOVERY_LIST_INCLUDE = {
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
} satisfies Prisma.RecoveryCaseInclude;

/** Participants see their own cases; campus staff see every case. */
function recoveryScope(user: CurrentUser): Prisma.RecoveryCaseWhereInput {
  return isStaff(user) ? {} : { OR: [{ ownerId: user.id }, { finderId: user.id }] };
}

/**
 * Lists recovery cases visible to the caller plus the staffed Safe Hubs
 * where handovers may take place.
 */
export const GET = withApiHandler(async (): Promise<Response> => {
  const user = await requireUser();

  const [cases, safeHubs] = await Promise.all([
    prisma.recoveryCase.findMany({
      where: recoveryScope(user),
      include: RECOVERY_LIST_INCLUDE,
      orderBy: { updatedAt: "desc" },
      take: RECOVERY_LIST_LIMIT,
    }),
    prisma.campusLocation.findMany({
      where: {
        isSafeHub: true,
        isActive: true,
        ...(user.institutionId ? { institutionId: user.institutionId } : {}),
      },
      select: { id: true, name: true, zone: true, buildingCode: true, description: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ cases, safeHubs, currentUserId: user.id });
});
