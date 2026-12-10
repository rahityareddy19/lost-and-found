import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { safeJsonParse } from "@/lib/utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connection();
    await ensureSeeded();
    const { id } = await context.params;
    const currentUser = await getCurrentUser();

    const lost = await prisma.lostReport.findFirst({
      where: { OR: [{ id }, { reportCode: id }], deletedAt: null },
      include: {
        campusLocation: true,
        images: true,
        user: { select: { id: true, name: true } },
        matches: {
          include: {
            foundReport: {
              include: { campusLocation: true, images: true },
            },
          },
          orderBy: { overallScore: "desc" },
        },
      },
    });

    if (lost) {
      const timeline = await prisma.auditLog.findMany({
        where: {
          OR: [
            { entityId: lost.id },
            { entityId: { in: lost.matches.map((m) => m.id) } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      });

      const related = await prisma.foundReport.findMany({
        where: {
          category: lost.category,
          deletedAt: null,
          moderationStatus: "APPROVED",
          status: { in: ["OPEN", "MATCHED"] },
        },
        include: { campusLocation: true, images: true },
        take: 3,
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        item: {
          ...serializeReportPublic(lost, "LOST", {
            distinctiveMarks: lost.distinctiveMarks,
            date: lost.dateLost,
            time: lost.timeLost,
            rewardInfo: lost.rewardInfo,
          }),
          reporterDisplayName:
            currentUser?.id === lost.userId
              ? `${lost.user.name} (You)`
              : "Verified Campus Member",
          isOwner: currentUser?.id === lost.userId,
        },
        matches: lost.matches.map((m) => ({
          id: m.id,
          overallScore: m.overallScore,
          confidenceLabel: m.confidenceLabel,
          status: m.status,
          reasons: safeJsonParse<string[]>(m.reasons, []),
          explanationSummary: m.explanationSummary,
          counterpart: serializeReportPublic(m.foundReport, "FOUND", {
            date: m.foundReport.dateFound,
            custodyLocation: m.foundReport.custodyLocation,
          }),
        })),
        related: related.map((r) =>
          serializeReportPublic(r, "FOUND", { date: r.dateFound })
        ),
        timeline,
      });
    }

    const found = await prisma.foundReport.findFirst({
      where: { OR: [{ id }, { reportCode: id }], deletedAt: null },
      include: {
        campusLocation: true,
        images: true,
        user: { select: { id: true, name: true } },
        matches: {
          include: {
            lostReport: {
              include: { campusLocation: true, images: true },
            },
          },
          orderBy: { overallScore: "desc" },
        },
      },
    });

    if (!found) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const timeline = await prisma.auditLog.findMany({
      where: {
        OR: [
          { entityId: found.id },
          { entityId: { in: found.matches.map((m) => m.id) } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    });

    const related = await prisma.lostReport.findMany({
      where: {
        category: found.category,
        deletedAt: null,
        moderationStatus: "APPROVED",
        status: { in: ["OPEN", "MATCHED"] },
      },
      include: { campusLocation: true, images: true },
      take: 3,
      orderBy: { createdAt: "desc" },
    });

    // IMPORTANT: Never return found.privateVerification or exact locationDetails!
    return NextResponse.json({
      item: {
        ...serializeReportPublic(found, "FOUND", {
          visibleDetails: found.visibleDetails,
          date: found.dateFound,
          time: found.timeFound,
          custodyLocation: found.custodyLocation,
          handoverPreference: found.handoverPreference,
          canDeliverToSecurity: found.canDeliverToSecurity,
        }),
        reporterDisplayName:
          currentUser?.id === found.userId
            ? `${found.user.name} (You)`
            : "Verified Campus Finder",
        isOwner: currentUser?.id === found.userId,
      },
      matches: found.matches.map((m) => ({
        id: m.id,
        overallScore: m.overallScore,
        confidenceLabel: m.confidenceLabel,
        status: m.status,
        reasons: safeJsonParse<string[]>(m.reasons, []),
        explanationSummary: m.explanationSummary,
        counterpart: serializeReportPublic(m.lostReport, "LOST", {
          date: m.lostReport.dateLost,
        }),
      })),
      related: related.map((r) =>
        serializeReportPublic(r, "LOST", { date: r.dateLost })
      ),
      timeline,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
