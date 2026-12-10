import { prisma } from "@/lib/prisma";
import { badRequest, conflict, notFound } from "@/lib/errors";
import {
  AGENT_NAMES,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  FLAG_STATUS,
  type ReportKind,
} from "@/lib/constants";
import type { FlagReportInput } from "@/lib/validation";
import { recordAgentLog, type ReportViewer } from "@/lib/agents/workflow";
import { REPORT_NOT_FOUND_MESSAGE, canViewReport } from "./report-visibility";

/**
 * Trust & Safety flags (`POST /api/flags`): any signed-in user can ask staff
 * to review a report they can see, once per report while the flag is open.
 */

const flagTargetSelect = {
  id: true,
  userId: true,
  moderationStatus: true,
  deletedAt: true,
} as const;

const createdFlagSelect = {
  id: true,
  reason: true,
  status: true,
  createdAt: true,
} as const;

export interface CreatedFlag {
  id: string;
  reason: string;
  status: string;
  createdAt: Date;
}

interface FlagTarget {
  id: string;
  userId: string;
  moderationStatus: string;
  deletedAt: Date | null;
}

function loadFlagTarget(kind: ReportKind, reportId: string): Promise<FlagTarget | null> {
  return kind === "LOST"
    ? prisma.lostReport.findUnique({ where: { id: reportId }, select: flagTargetSelect })
    : prisma.foundReport.findUnique({ where: { id: reportId }, select: flagTargetSelect });
}

/** Foreign-key columns linking a flag to its lost or found report. */
function flagReportLink(
  kind: ReportKind,
  reportId: string
): { lostReportId: string | null; foundReportId: string | null } {
  return {
    lostReportId: kind === "LOST" ? reportId : null,
    foundReportId: kind === "FOUND" ? reportId : null,
  };
}

/**
 * Files a flag for staff review. Rejects reports the reporter cannot see
 * (404), the reporter's own reports (400) and duplicate open flags (409).
 */
export async function flagReport(
  reporter: ReportViewer,
  input: FlagReportInput
): Promise<CreatedFlag> {
  const target = await loadFlagTarget(input.reportType, input.reportId);
  if (!target || !canViewReport(reporter, target)) throw notFound(REPORT_NOT_FOUND_MESSAGE);
  if (target.userId === reporter.id) throw badRequest("You cannot flag your own report.");

  const link = flagReportLink(input.reportType, target.id);
  const openFlag = await prisma.reportFlag.findFirst({
    where: { reporterId: reporter.id, status: FLAG_STATUS.OPEN, ...link },
    select: { id: true },
  });
  if (openFlag) {
    throw conflict("You have already flagged this report. Campus staff will review it shortly.");
  }

  const flag = await prisma.reportFlag.create({
    data: {
      reporterId: reporter.id,
      ...link,
      reason: input.reason,
      details: input.details || null,
      status: FLAG_STATUS.OPEN,
    },
    select: createdFlagSelect,
  });

  await recordAgentLog({
    actorId: reporter.id,
    agentName: AGENT_NAMES.SAFETY,
    action: AUDIT_ACTIONS.REPORT_FLAGGED,
    entityType: AUDIT_ENTITY_TYPES.REPORT_FLAG,
    entityId: flag.id,
    summary: `Trust & Safety Agent queued a user flag (${input.reason}) for campus staff review.`,
  });

  return flag;
}
