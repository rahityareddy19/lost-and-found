import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { withApiHandler } from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { safeJsonParse } from "@/lib/utils";
import { AGENT_NAMES, MATCH_STATUS, RECOVERY_STAGE, REPORT_STATUS } from "@/lib/constants";

/** Size of the "recent reports" feed (also the per-kind fetch size). */
const RECENT_REPORT_LIMIT = 6;
const MATCH_ALERT_LIMIT = 8;
const NOTIFICATION_PREVIEW_LIMIT = 6;
const AI_ACTIVITY_LIMIT = 10;

const ACTIVE_REPORT_STATUSES = [
  REPORT_STATUS.OPEN,
  REPORT_STATUS.MATCHED,
  REPORT_STATUS.IN_RECOVERY,
];

const COMPLETED_RECOVERY_STAGES = [RECOVERY_STAGE.ITEM_RETURNED, RECOVERY_STAGE.CASE_CLOSED];

/** AI agents whose activity is surfaced in the dashboard timeline. */
const AI_AGENT_NAMES = [
  AGENT_NAMES.INTAKE,
  AGENT_NAMES.IMAGE,
  AGENT_NAMES.MATCHING,
  AGENT_NAMES.VERIFICATION,
  AGENT_NAMES.NOTIFICATION,
  AGENT_NAMES.RECOVERY,
  AGENT_NAMES.SAFETY,
];

const REPORT_CARD_INCLUDE = {
  campusLocation: true,
  images: true,
} satisfies Prisma.LostReportInclude & Prisma.FoundReportInclude;

/**
 * Personal dashboard: the caller's reports, matches, recovery cases,
 * notifications and the AI agent activity that concerns them. Every query is
 * scoped to the signed-in user; aggregate counts use COUNT queries.
 */
export const GET = withApiHandler(async (): Promise<Response> => {
  const user = await requireUser();
  const ownReports = { userId: user.id, deletedAt: null };
  const matchWhere: Prisma.PotentialMatchWhereInput = {
    OR: [{ lostReport: { userId: user.id } }, { foundReport: { userId: user.id } }],
    lostReport: { deletedAt: null },
    foundReport: { deletedAt: null },
    status: { not: MATCH_STATUS.REJECTED },
  };

  const [
    activeLost,
    activeFound,
    lostReports,
    foundReports,
    matchCount,
    matches,
    recoveryCases,
    notifications,
    aiLogs,
  ] = await Promise.all([
    prisma.lostReport.count({ where: { ...ownReports, status: { in: ACTIVE_REPORT_STATUSES } } }),
    prisma.foundReport.count({ where: { ...ownReports, status: { in: ACTIVE_REPORT_STATUSES } } }),
    prisma.lostReport.findMany({
      where: ownReports,
      include: REPORT_CARD_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: RECENT_REPORT_LIMIT,
    }),
    prisma.foundReport.findMany({
      where: ownReports,
      include: REPORT_CARD_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: RECENT_REPORT_LIMIT,
    }),
    prisma.potentialMatch.count({ where: matchWhere }),
    prisma.potentialMatch.findMany({
      where: matchWhere,
      include: {
        lostReport: { select: { id: true, title: true, userId: true } },
        foundReport: { select: { id: true, title: true } },
      },
      orderBy: { overallScore: "desc" },
      take: MATCH_ALERT_LIMIT,
    }),
    prisma.recoveryCase.findMany({
      where: { OR: [{ ownerId: user.id }, { finderId: user.id }] },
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
      take: NOTIFICATION_PREVIEW_LIMIT,
    }),
    // Only the caller's own agent activity: other users' audit summaries stay private.
    prisma.auditLog.findMany({
      where: { actorId: user.id, agentName: { in: AI_AGENT_NAMES } },
      select: { id: true, agentName: true, action: true, summary: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: AI_ACTIVITY_LIMIT,
    }),
  ]);

  const access = { viewer: user };
  const recentReports = [
    ...lostReports.map((l) =>
      serializeReportPublic(l, "LOST", { date: l.dateLost, time: l.timeLost }, access)
    ),
    ...foundReports.map((f) =>
      serializeReportPublic(f, "FOUND", { date: f.dateFound, time: f.timeFound }, access)
    ),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, RECENT_REPORT_LIMIT);

  const successfulRecoveries = recoveryCases.filter((c) =>
    COMPLETED_RECOVERY_STAGES.some((stage) => stage === c.stage)
  ).length;

  return NextResponse.json({
    user,
    summary: {
      activeLost,
      foundReports: activeFound,
      potentialMatches: matchCount,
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
});
