import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { FLAG_STATUS, VERIFICATION_OUTCOME, type Role } from "@/lib/constants";
import { isAdmin } from "@/lib/policy";
import { safeJsonParse } from "@/lib/utils";
import { scopeInstitutionId } from "@/lib/admin/policy";
import {
  ACCURATE_MATCH_STATUSES,
  ADMIN_AUDIT_LOG_LIMIT,
  ADMIN_QUEUE_LIMIT,
  ADMIN_REPORT_LIST_LIMIT,
  ADMIN_TREND_WEEKS,
  ADMIN_USER_LIST_LIMIT,
  OPEN_CASE_STATUSES,
  REPORT_KIND,
  REVIEWABLE_MATCH_STATUSES,
  SUCCESSFUL_RECOVERY_STAGES,
} from "@/lib/admin/constants";
import {
  buildWeeklyTrend,
  mergeCategoryCounts,
  mergeLocationCounts,
  percentage,
  trendWindowStart,
} from "@/lib/admin/analytics";
import type {
  AdminAuditLog,
  AdminCharts,
  AdminClaimReview,
  AdminFlag,
  AdminKpis,
  AdminLocation,
  AdminOverview,
  AdminReportRow,
  AdminUser,
  ClaimAnswer,
} from "@/types/admin";

/**
 * Read model for the staff console. Every query is scoped to the viewer's
 * institution (when the account has one), selects only the columns the UI
 * renders, and is bounded. Independent queries run concurrently.
 */

/** Prisma filters derived once from the viewer's institution. */
interface OverviewScope {
  /** Shared by lost and found reports: live (not soft-deleted) rows of the institution. */
  report: { deletedAt: null; institutionId?: string };
  match: Prisma.PotentialMatchWhereInput;
  recovery: Prisma.RecoveryCaseWhereInput;
  flag: Prisma.ReportFlagWhereInput;
  location: Prisma.CampusLocationWhereInput;
  user: Prisma.UserWhereInput;
  audit: Prisma.AuditLogWhereInput;
}

function buildScope(institutionId: string | null): OverviewScope {
  if (!institutionId) {
    return {
      report: { deletedAt: null },
      match: {},
      recovery: {},
      flag: {},
      location: {},
      user: {},
      audit: {},
    };
  }
  return {
    report: { deletedAt: null, institutionId },
    match: { lostReport: { institutionId } },
    recovery: { match: { lostReport: { institutionId } } },
    flag: { OR: [{ lostReport: { institutionId } }, { foundReport: { institutionId } }] },
    location: { institutionId },
    user: { institutionId },
    // Audit rows have no institution column; scope them through the actor.
    audit: { actor: { institutionId } },
  };
}

function pendingClaimWhere(scope: OverviewScope): Prisma.VerificationAttemptWhereInput {
  return {
    outcome: VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW,
    match: { ...scope.match, status: { in: [...REVIEWABLE_MATCH_STATUSES] } },
  };
}

async function loadKpis(scope: OverviewScope): Promise<AdminKpis> {
  const openWhere = { ...scope.report, status: { in: [...OPEN_CASE_STATUSES] } };
  const [
    lostTotal,
    foundTotal,
    lostOpen,
    foundOpen,
    successfulRecoveries,
    pendingClaims,
    suspiciousActivity,
    matchTotal,
    matchAccurate,
  ] = await Promise.all([
    prisma.lostReport.count({ where: scope.report }),
    prisma.foundReport.count({ where: scope.report }),
    prisma.lostReport.count({ where: openWhere }),
    prisma.foundReport.count({ where: openWhere }),
    prisma.recoveryCase.count({
      where: { ...scope.recovery, stage: { in: [...SUCCESSFUL_RECOVERY_STAGES] } },
    }),
    prisma.verificationAttempt.count({ where: pendingClaimWhere(scope) }),
    prisma.reportFlag.count({ where: { ...scope.flag, status: FLAG_STATUS.OPEN } }),
    prisma.potentialMatch.count({ where: scope.match }),
    prisma.potentialMatch.count({
      where: { ...scope.match, status: { in: [...ACCURATE_MATCH_STATUSES] } },
    }),
  ]);
  return {
    totalReports: lostTotal + foundTotal,
    openCases: lostOpen + foundOpen,
    successfulRecoveries,
    pendingClaims,
    suspiciousActivity,
    matchAccuracy: percentage(matchAccurate, matchTotal),
  };
}

async function loadLocationChart(scope: OverviewScope): Promise<AdminCharts["reportsByLocation"]> {
  const [lost, found] = await Promise.all([
    prisma.lostReport.groupBy({
      by: ["campusLocationId"],
      where: scope.report,
      _count: { _all: true },
    }),
    prisma.foundReport.groupBy({
      by: ["campusLocationId"],
      where: scope.report,
      _count: { _all: true },
    }),
  ]);
  const counts = [...lost, ...found].map((g) => ({
    key: g.campusLocationId,
    count: g._count._all,
  }));
  const ids = Array.from(new Set(counts.map((c) => c.key)));
  const names = await prisma.campusLocation.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  return mergeLocationCounts(counts, new Map(names.map((n) => [n.id, n.name])));
}

async function loadCharts(scope: OverviewScope, now: Date): Promise<AdminCharts> {
  const since = trendWindowStart(now, ADMIN_TREND_WEEKS);
  const [lostByCategory, foundByCategory, reportsByLocation, matches, recoveries] =
    await Promise.all([
      prisma.lostReport.groupBy({ by: ["category"], where: scope.report, _count: { _all: true } }),
      prisma.foundReport.groupBy({ by: ["category"], where: scope.report, _count: { _all: true } }),
      loadLocationChart(scope),
      prisma.potentialMatch.findMany({
        where: { ...scope.match, createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      prisma.recoveryCase.findMany({
        where: {
          ...scope.recovery,
          stage: { in: [...SUCCESSFUL_RECOVERY_STAGES] },
          updatedAt: { gte: since },
        },
        select: { updatedAt: true },
      }),
    ]);
  const toCounts = (rows: Array<{ category: string; _count: { _all: number } }>) =>
    rows.map((r) => ({ key: r.category, count: r._count._all }));

  return {
    reportsByCategory: mergeCategoryCounts(toCounts(lostByCategory), toCounts(foundByCategory)),
    reportsByLocation,
    recoveryTrends: buildWeeklyTrend({
      matchDates: matches.map((m) => m.createdAt),
      recoveryDates: recoveries.map((r) => r.updatedAt),
      now,
      weeks: ADMIN_TREND_WEEKS,
    }),
  };
}

const reportRowSelect = {
  id: true,
  reportCode: true,
  title: true,
  category: true,
  status: true,
  moderationStatus: true,
  createdAt: true,
  campusLocation: { select: { name: true } },
  user: { select: { name: true } },
} as const;

type ReportRowRecord = Prisma.LostReportGetPayload<{ select: typeof reportRowSelect }>;

function toReportRow(type: AdminReportRow["type"], r: ReportRowRecord): AdminReportRow {
  return {
    id: r.id,
    type,
    reportCode: r.reportCode,
    title: r.title,
    category: r.category,
    status: r.status,
    moderationStatus: r.moderationStatus,
    locationName: r.campusLocation.name,
    reporterName: r.user.name,
    createdAt: r.createdAt.toISOString(),
  };
}

async function loadReportRows(scope: OverviewScope): Promise<AdminReportRow[]> {
  const query = {
    where: scope.report,
    select: reportRowSelect,
    orderBy: { createdAt: "desc" as const },
    take: ADMIN_REPORT_LIST_LIMIT,
  };
  const [lost, found] = await Promise.all([
    prisma.lostReport.findMany(query),
    prisma.foundReport.findMany(query),
  ]);
  return [
    ...lost.map((r) => toReportRow(REPORT_KIND.LOST, r)),
    ...found.map((r) => toReportRow(REPORT_KIND.FOUND, r)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

interface StoredAnswer {
  questionId: string;
  answer: string;
}

function isStoredAnswer(value: unknown): value is StoredAnswer {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as StoredAnswer).questionId === "string" &&
    typeof (value as StoredAnswer).answer === "string"
  );
}

/** Pairs the claimant's stored answers with the question text staff need to judge them. */
function pairAnswers(
  answersJson: string,
  questions: ReadonlyArray<{ id: string; questionText: string }>
): ClaimAnswer[] {
  const raw = safeJsonParse<unknown>(answersJson, []);
  const answers = Array.isArray(raw) ? raw.filter(isStoredAnswer) : [];
  const textById = new Map(questions.map((q) => [q.id, q.questionText]));
  return answers.map((a) => ({
    question: textById.get(a.questionId) ?? "Verification question",
    answer: a.answer,
  }));
}

async function loadPendingClaims(scope: OverviewScope): Promise<AdminClaimReview[]> {
  const attempts = await prisma.verificationAttempt.findMany({
    where: pendingClaimWhere(scope),
    select: {
      id: true,
      score: true,
      outcome: true,
      aiEvaluation: true,
      answersJson: true,
      createdAt: true,
      claimant: { select: { name: true } },
      match: {
        select: {
          lostReport: { select: { title: true, reportCode: true } },
          // privateVerification is the finder's sealed answer key. It is
          // returned ONLY here (staff-only route) because a human reviewer
          // must compare it with the claimant's answers to adjudicate.
          foundReport: { select: { title: true, reportCode: true, privateVerification: true } },
          verificationQuestions: {
            select: { id: true, questionText: true },
            orderBy: { orderIndex: "asc" },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: ADMIN_QUEUE_LIMIT,
  });
  return attempts.map((a) => ({
    id: a.id,
    score: a.score,
    outcome: a.outcome,
    aiEvaluation: a.aiEvaluation,
    answers: pairAnswers(a.answersJson, a.match.verificationQuestions),
    createdAt: a.createdAt.toISOString(),
    claimantName: a.claimant.name,
    lostReport: a.match.lostReport,
    foundReport: a.match.foundReport,
  }));
}

async function loadFlags(scope: OverviewScope): Promise<AdminFlag[]> {
  const target = { select: { title: true, reportCode: true } } as const;
  const flags = await prisma.reportFlag.findMany({
    where: scope.flag,
    select: {
      id: true,
      reason: true,
      details: true,
      status: true,
      createdAt: true,
      reporter: { select: { name: true } },
      lostReport: target,
      foundReport: target,
    },
    orderBy: { createdAt: "desc" },
    take: ADMIN_QUEUE_LIMIT,
  });
  return flags.map((f) => ({
    id: f.id,
    reason: f.reason,
    details: f.details,
    status: f.status,
    createdAt: f.createdAt.toISOString(),
    reporterName: f.reporter.name,
    target: f.lostReport ?? f.foundReport ?? null,
  }));
}

function loadLocations(scope: OverviewScope): Promise<AdminLocation[]> {
  return prisma.campusLocation.findMany({
    where: scope.location,
    select: {
      id: true,
      name: true,
      buildingCode: true,
      zone: true,
      isSafeHub: true,
      isActive: true,
    },
    orderBy: { name: "asc" },
  });
}

async function loadUsers(scope: OverviewScope): Promise<AdminUser[]> {
  const users = await prisma.user.findMany({
    where: scope.user,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isSuspended: true,
      isDemo: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: ADMIN_USER_LIST_LIMIT,
  });
  return users.map((u) => ({
    ...u,
    role: u.role as Role,
    createdAt: u.createdAt.toISOString(),
  }));
}

async function loadAuditLogs(scope: OverviewScope): Promise<AdminAuditLog[]> {
  const logs = await prisma.auditLog.findMany({
    where: scope.audit,
    select: { id: true, agentName: true, action: true, summary: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: ADMIN_AUDIT_LOG_LIMIT,
  });
  return logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }));
}

/**
 * Builds the full console payload for a staff/admin viewer. User accounts
 * (and therefore email addresses) are only loaded for administrators, who
 * are the only role allowed to manage them.
 */
export async function getAdminOverview(
  viewer: CurrentUser,
  now = new Date()
): Promise<AdminOverview> {
  const institutionId = scopeInstitutionId(viewer);
  const scope = buildScope(institutionId);
  const canManageUsers = isAdmin(viewer);

  const [kpis, charts, reports, pendingClaims, flags, locations, users, auditLogs] =
    await Promise.all([
      loadKpis(scope),
      loadCharts(scope, now),
      loadReportRows(scope),
      loadPendingClaims(scope),
      loadFlags(scope),
      loadLocations(scope),
      canManageUsers ? loadUsers(scope) : Promise.resolve([]),
      loadAuditLogs(scope),
    ]);

  return {
    scope:
      institutionId && viewer.institution
        ? { institutionId, institutionName: viewer.institution.name }
        : null,
    canManageUsers,
    kpis,
    charts,
    reports,
    pendingClaims,
    flags,
    locations,
    users,
    auditLogs,
  };
}
