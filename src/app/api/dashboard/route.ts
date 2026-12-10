import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { safeJsonParse } from "@/lib/utils";

export async function GET() {
  try {
    const user = await requireUser();

    const [lostReports, foundReports, matches, recoveryCases, notifications, aiLogs] =
      await Promise.all([
        prisma.lostReport.findMany({
          where: { userId: user.id, deletedAt: null },
          include: { campusLocation: true, images: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.foundReport.findMany({
          where: { userId: user.id, deletedAt: null },
          include: { campusLocation: true, images: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.potentialMatch.findMany({
          where: {
            OR: [
              { lostReport: { userId: user.id } },
              { foundReport: { userId: user.id } },
            ],
            status: { not: "REJECTED" },
          },
          include: {
            lostReport: { include: { campusLocation: true, images: true } },
            foundReport: { include: { campusLocation: true, images: true } },
          },
          orderBy: { overallScore: "desc" },
          take: 8,
        }),
        prisma.recoveryCase.findMany({
          where: {
            OR: [{ ownerId: user.id }, { finderId: user.id }],
          },
          include: {
            match: {
              include: {
                lostReport: { select: { id: true, title: true, reportCode: true } },
                foundReport: { select: { id: true, title: true, reportCode: true } },
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 6,
        }),
        prisma.auditLog.findMany({
          where: {
            agentName: {
              in: [
                "INTAKE_AGENT",
                "IMAGE_AGENT",
                "MATCHING_AGENT",
                "VERIFICATION_AGENT",
                "NOTIFICATION_AGENT",
                "RECOVERY_AGENT",
                "SAFETY_AGENT",
              ],
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);

    const activeLost = lostReports.filter((r) =>
      ["OPEN", "MATCHED", "IN_RECOVERY"].includes(r.status)
    ).length;
    const activeFound = foundReports.filter((r) =>
      ["OPEN", "MATCHED", "IN_RECOVERY"].includes(r.status)
    ).length;
    const successfulRecoveries = recoveryCases.filter((c) =>
      ["ITEM_RETURNED", "CASE_CLOSED"].includes(c.stage)
    ).length;

    const recentReports = [
      ...lostReports.map((l) =>
        serializeReportPublic(l, "LOST", { date: l.dateLost, time: l.timeLost })
      ),
      ...foundReports.map((f) =>
        serializeReportPublic(f, "FOUND", { date: f.dateFound, time: f.timeFound })
      ),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 6);

    return NextResponse.json({
      user,
      summary: {
        activeLost,
        foundReports: activeFound,
        potentialMatches: matches.length,
        successfulRecoveries,
      },
      recentReports,
      matchAlerts: matches.map((m) => ({
        id: m.id,
        overallScore: m.overallScore,
        confidenceLabel: m.confidenceLabel,
        status: m.status,
        reasons: safeJsonParse<string[]>(m.reasons, []),
        lostTitle: m.lostReport.title,
        foundTitle: m.foundReport.title,
        lostId: m.lostReport.id,
        foundId: m.foundReport.id,
        isUserOwner: m.lostReport.userId === user.id,
        createdAt: m.createdAt,
      })),
      recoveryCases,
      notifications,
      aiActivity: aiLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
