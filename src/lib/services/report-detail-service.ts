import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { isMatchParticipant } from "@/lib/policy";
import { safeJsonParse } from "@/lib/utils";
import {
  AGENT_NAMES,
  AUDIT_ENTITY_TYPES,
  MATCHABLE_REPORT_STATUSES,
  type ReportKind,
} from "@/lib/constants";
import type { PublicReport, ReportViewer } from "@/lib/agents/workflow";
import {
  allImages,
  foundCardSelect,
  foundPublicColumns,
  lostCardSelect,
  lostPublicColumns,
  toPublicFound,
  toPublicLost,
} from "./report-projections";
import {
  PUBLIC_REPORT_WHERE,
  REPORT_NOT_FOUND_MESSAGE,
  byIdOrCode,
  canViewReport,
  hasPrivilegedReportAccess,
} from "./report-visibility";

/**
 * Item detail page data (`GET /api/reports/[id]`), shaped per viewer:
 * hidden reports 404 for the public, handover details are limited to match
 * participants and staff, and the agent timeline is sanitised.
 */

const RELATED_REPORTS_LIMIT = 3;
const TIMELINE_LIMIT = 12;

/** Agents whose timeline entries are safe to show publicly. */
const PUBLIC_TIMELINE_AGENTS = [AGENT_NAMES.INTAKE, AGENT_NAMES.IMAGE, AGENT_NAMES.MATCHING];

const REPORTER_LABEL: Record<ReportKind, string> = {
  LOST: "Verified Campus Member",
  FOUND: "Verified Campus Finder",
};

const matchSummaryColumns = {
  id: true,
  overallScore: true,
  confidenceLabel: true,
  status: true,
  reasons: true,
  explanationSummary: true,
} as const;

const strongestFirst = { overallScore: "desc" } as const;

const lostDetailSelect = {
  ...lostPublicColumns,
  images: allImages,
  matches: {
    select: { ...matchSummaryColumns, foundReport: { select: foundCardSelect } },
    orderBy: strongestFirst,
  },
} as const satisfies Prisma.LostReportSelect;

const foundDetailSelect = {
  ...foundPublicColumns,
  images: allImages,
  matches: {
    select: { ...matchSummaryColumns, lostReport: { select: lostCardSelect } },
    orderBy: strongestFirst,
  },
} as const satisfies Prisma.FoundReportSelect;

/** Safe audit columns only: no actor ids and no internal metadata. */
const timelineSelect = {
  id: true,
  agentName: true,
  summary: true,
  createdAt: true,
} as const satisfies Prisma.AuditLogSelect;

type LostDetailRow = Prisma.LostReportGetPayload<{ select: typeof lostDetailSelect }>;
type FoundDetailRow = Prisma.FoundReportGetPayload<{ select: typeof foundDetailSelect }>;
type MatchSummaryRow = Prisma.PotentialMatchGetPayload<{ select: typeof matchSummaryColumns }>;

/** Signed-in viewer of the detail page (name is used for the "(You)" label). */
export interface DetailViewer extends ReportViewer {
  name: string;
}

export type TimelineEntry = Prisma.AuditLogGetPayload<{ select: typeof timelineSelect }>;

export interface DetailMatch {
  id: string;
  overallScore: number;
  confidenceLabel: string;
  status: string;
  reasons: string[];
  explanationSummary: string;
  counterpart: PublicReport;
}

export interface ReportDetail {
  item: PublicReport & { reporterDisplayName: string };
  matches: DetailMatch[];
  related: PublicReport[];
  timeline: TimelineEntry[];
}

function isParticipant(
  viewer: DetailViewer | null,
  lostOwnerId: string,
  foundOwnerId: string
): boolean {
  return (
    viewer !== null &&
    isMatchParticipant(viewer, {
      lostReport: { userId: lostOwnerId },
      foundReport: { userId: foundOwnerId },
    })
  );
}

function toDetailMatch(match: MatchSummaryRow, counterpart: PublicReport): DetailMatch {
  return {
    id: match.id,
    overallScore: match.overallScore,
    confidenceLabel: match.confidenceLabel,
    status: match.status,
    reasons: safeJsonParse<string[]>(match.reasons, []),
    explanationSummary: match.explanationSummary,
    counterpart,
  };
}

function withReporterLabel(item: PublicReport, viewer: DetailViewer | null): ReportDetail["item"] {
  const reporterDisplayName =
    item.isOwner && viewer ? `${viewer.name} (You)` : REPORTER_LABEL[item.type];
  return { ...item, reporterDisplayName };
}

/** Approved, still-open reports of the opposite kind in the same category. */
function relatedWhere(category: string): {
  category: string;
  deletedAt: null;
  moderationStatus: string;
  status: { in: string[] };
} {
  return {
    ...PUBLIC_REPORT_WHERE,
    category,
    status: { in: [...MATCHABLE_REPORT_STATUSES] },
  };
}

/**
 * Owners and staff see every entry on the report and all of its matches.
 * Everyone else only sees intake, image and matching agent entries on the
 * report and on the matches already shown to them.
 */
function loadTimeline(params: {
  kind: ReportKind;
  reportId: string;
  allMatchIds: string[];
  visibleMatchIds: string[];
  privileged: boolean;
}): Promise<TimelineEntry[]> {
  const entities: Prisma.AuditLogWhereInput[] = [
    {
      entityType:
        params.kind === "LOST" ? AUDIT_ENTITY_TYPES.LOST_REPORT : AUDIT_ENTITY_TYPES.FOUND_REPORT,
      entityId: params.reportId,
    },
    {
      entityType: AUDIT_ENTITY_TYPES.POTENTIAL_MATCH,
      entityId: { in: params.privileged ? params.allMatchIds : params.visibleMatchIds },
    },
  ];
  const where: Prisma.AuditLogWhereInput = params.privileged
    ? { OR: entities }
    : { OR: entities, agentName: { in: PUBLIC_TIMELINE_AGENTS } };

  return prisma.auditLog.findMany({
    where,
    select: timelineSelect,
    orderBy: { createdAt: "desc" },
    take: TIMELINE_LIMIT,
  });
}

async function buildLostDetail(
  lost: LostDetailRow,
  viewer: DetailViewer | null
): Promise<ReportDetail> {
  const visibleMatches = lost.matches.filter((m) => canViewReport(viewer, m.foundReport));
  const [timeline, related] = await Promise.all([
    loadTimeline({
      kind: "LOST",
      reportId: lost.id,
      allMatchIds: lost.matches.map((m) => m.id),
      visibleMatchIds: visibleMatches.map((m) => m.id),
      privileged: hasPrivilegedReportAccess(viewer, lost.userId),
    }),
    prisma.foundReport.findMany({
      where: relatedWhere(lost.category),
      select: foundCardSelect,
      orderBy: { createdAt: "desc" },
      take: RELATED_REPORTS_LIMIT,
    }),
  ]);

  return {
    item: withReporterLabel(toPublicLost(lost, { viewer }), viewer),
    matches: visibleMatches.map((m) =>
      toDetailMatch(
        m,
        toPublicFound(m.foundReport, {
          viewer,
          isMatchParticipant: isParticipant(viewer, lost.userId, m.foundReport.userId),
        })
      )
    ),
    related: related.map((report) => toPublicFound(report, { viewer })),
    timeline,
  };
}

async function buildFoundDetail(
  found: FoundDetailRow,
  viewer: DetailViewer | null
): Promise<ReportDetail> {
  const visibleMatches = found.matches.filter((m) => canViewReport(viewer, m.lostReport));
  const viewerIsParticipant = visibleMatches.some((m) =>
    isParticipant(viewer, m.lostReport.userId, found.userId)
  );
  const [timeline, related] = await Promise.all([
    loadTimeline({
      kind: "FOUND",
      reportId: found.id,
      allMatchIds: found.matches.map((m) => m.id),
      visibleMatchIds: visibleMatches.map((m) => m.id),
      privileged: hasPrivilegedReportAccess(viewer, found.userId),
    }),
    prisma.lostReport.findMany({
      where: relatedWhere(found.category),
      select: lostCardSelect,
      orderBy: { createdAt: "desc" },
      take: RELATED_REPORTS_LIMIT,
    }),
  ]);

  return {
    item: withReporterLabel(
      toPublicFound(found, { viewer, isMatchParticipant: viewerIsParticipant }),
      viewer
    ),
    matches: visibleMatches.map((m) =>
      toDetailMatch(
        m,
        toPublicLost(m.lostReport, {
          viewer,
          isMatchParticipant: isParticipant(viewer, m.lostReport.userId, found.userId),
        })
      )
    ),
    related: related.map((report) => toPublicLost(report, { viewer })),
    timeline,
  };
}

/**
 * Loads a report by id or report code for the given viewer. Reports the
 * viewer may not see (hidden, pending, deleted) are reported as not found.
 */
export async function getReportDetail(
  ref: string,
  viewer: DetailViewer | null
): Promise<ReportDetail> {
  const [lost, found] = await Promise.all([
    prisma.lostReport.findFirst({ where: byIdOrCode(ref), select: lostDetailSelect }),
    prisma.foundReport.findFirst({ where: byIdOrCode(ref), select: foundDetailSelect }),
  ]);
  if (lost && canViewReport(viewer, lost)) return buildLostDetail(lost, viewer);
  if (found && canViewReport(viewer, found)) return buildFoundDetail(found, viewer);
  throw notFound(REPORT_NOT_FOUND_MESSAGE);
}
