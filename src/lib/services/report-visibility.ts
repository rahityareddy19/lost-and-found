import { MATCHABLE_REPORT_STATUSES, MODERATION_STATUS } from "@/lib/constants";
import { notFound } from "@/lib/errors";
import { isStaff } from "@/lib/policy";
import { idSchema } from "@/lib/validation";
import type { ReportViewer } from "@/lib/agents/workflow";
import type { ReportVisibilityState } from "./report-projections";

/** Prisma filter for reports anyone may see: approved by moderation and not deleted. */
export const PUBLIC_REPORT_WHERE = {
  deletedAt: null,
  moderationStatus: MODERATION_STATUS.APPROVED,
} as const;

/** Shared 404 so hidden, deleted and non-existent reports are indistinguishable. */
export const REPORT_NOT_FOUND_MESSAGE = "Report not found.";

/**
 * Who may view a report:
 * - campus staff: everything, including hidden or deleted reports;
 * - the owner: their own reports unless deleted (e.g. while pending moderation);
 * - everyone else: only approved, non-deleted reports.
 */
export function canViewReport(
  viewer: ReportViewer | null | undefined,
  report: ReportVisibilityState
): boolean {
  if (isStaff(viewer)) return true;
  if (report.deletedAt !== null) return false;
  if (viewer && viewer.id === report.userId) return true;
  return report.moderationStatus === MODERATION_STATUS.APPROVED;
}

/** Owners and staff see the full activity timeline of a report. */
export function hasPrivilegedReportAccess(
  viewer: ReportViewer | null | undefined,
  ownerId: string
): boolean {
  return isStaff(viewer) || (viewer != null && viewer.id === ownerId);
}

/** Whether a report can still be matched, claimed or contacted about. */
export function isOpenForResponses(report: { status: string }): boolean {
  return (MATCHABLE_REPORT_STATUSES as readonly string[]).includes(report.status);
}

/**
 * Validates a report id or report code taken from the URL. Malformed values
 * get the same 404 as unknown ones, so probing reveals nothing.
 */
export function parseReportRef(raw: string): string {
  const parsed = idSchema.safeParse(raw);
  if (!parsed.success) throw notFound(REPORT_NOT_FOUND_MESSAGE);
  return parsed.data;
}

/** Matches a report by its database id or its public report code. */
export function byIdOrCode(ref: string): { OR: [{ id: string }, { reportCode: string }] } {
  return { OR: [{ id: ref }, { reportCode: ref }] };
}
