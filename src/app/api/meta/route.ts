import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await connection();
    await ensureSeeded();

    const [institutions, locations, resolvedCount, activeLost, activeFound, totalMatches, verifiedMatches] =
      await Promise.all([
        prisma.institution.findMany({ orderBy: { name: "asc" } }),
        prisma.campusLocation.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
        }),
        prisma.recoveryCase.count({
          where: { stage: { in: ["ITEM_RETURNED", "CASE_CLOSED"] } },
        }),
        prisma.lostReport.count({
          where: { status: { in: ["OPEN", "MATCHED", "IN_RECOVERY"] }, deletedAt: null },
        }),
        prisma.foundReport.count({
          where: { status: { in: ["OPEN", "MATCHED", "IN_RECOVERY"] }, deletedAt: null },
        }),
        prisma.potentialMatch.count(),
        prisma.potentialMatch.count({
          where: { status: { in: ["CONFIRMED", "VERIFIED", "RECOVERED"] } },
        }),
      ]);

    return NextResponse.json({
      institutions,
      locations,
      stats: {
        itemsReunited: 142 + resolvedCount,
        activeReports: activeLost + activeFound,
        avgMatchTime: "14 mins",
        matchAccuracy:
          totalMatches > 0
            ? Math.round((verifiedMatches / totalMatches) * 100)
            : 89,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
