import {
  FLAG_STATUS,
  MATCH_STATUS,
  MODERATION_STATUS,
  REPORT_STATUS,
  type FlagStatus,
  type MatchStatus,
  type ModerationStatus,
  type RecoveryStage,
  type ReportKind,
  type ReportStatus,
} from "@/lib/constants";

/**
 * Admin-console vocabulary and limits. Kept beside the admin services (rather
 * than in the shared constants file) because only the staff console, its API
 * routes and its tests depend on them.
 */

/** Discriminator values accepted by `POST /api/admin/action`. */
export const ADMIN_ACTIONS = {
  MODERATE_REPORT: "moderate_report",
  REVIEW_CLAIM: "review_claim",
  MANUAL_MATCH: "manual_match",
  RESOLVE_FLAG: "resolve_flag",
  UPDATE_USER: "update_user",
  CREATE_LOCATION: "create_location",
  TOGGLE_LOCATION: "toggle_location",
} as const;
/** Union of admin action discriminators. */
export type AdminActionName = (typeof ADMIN_ACTIONS)[keyof typeof ADMIN_ACTIONS];

/** Actions that change accounts and therefore need an ADMIN (not just STAFF). */
export const ADMIN_ONLY_ACTIONS: ReadonlySet<AdminActionName> = new Set([
  ADMIN_ACTIONS.UPDATE_USER,
]);

/** Named report kinds, so code compares against constants rather than literals. */
export const REPORT_KIND = {
  LOST: "LOST",
  FOUND: "FOUND",
} as const satisfies Record<ReportKind, ReportKind>;

/** Staff decision on a claim escalated to manual review. */
export const CLAIM_DECISIONS = {
  APPROVE: "APPROVE",
  REJECT: "REJECT",
} as const;
/** Union of claim decisions. */
export type ClaimDecision = (typeof CLAIM_DECISIONS)[keyof typeof CLAIM_DECISIONS];

/** Moderation states a staff member may set (PENDING is system-assigned). */
export const MODERATION_DECISIONS = [
  MODERATION_STATUS.APPROVED,
  MODERATION_STATUS.HIDDEN,
  MODERATION_STATUS.ARCHIVED,
] as const satisfies readonly ModerationStatus[];

/** Terminal flag states a staff member may resolve an open flag to. */
export const FLAG_RESOLUTIONS = [
  FLAG_STATUS.DISMISSED,
  FLAG_STATUS.ACTION_TAKEN,
] as const satisfies readonly FlagStatus[];

/** Flags that still need attention and may therefore be resolved. */
export const RESOLVABLE_FLAG_STATUSES: readonly FlagStatus[] = [
  FLAG_STATUS.OPEN,
  FLAG_STATUS.REVIEWED,
];

/**
 * Match states in which a manual claim review is still meaningful. Matches
 * that are already RECOVERED, VERIFIED or REJECTED must never be overwritten.
 */
export const REVIEWABLE_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.MANUAL_REVIEW,
  MATCH_STATUS.VERIFYING,
];

/** Existing match states that a staff "manual link" may (re)open as PENDING. */
export const RELINKABLE_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.PENDING,
  MATCH_STATUS.REJECTED,
];

/** Match states counted as correct predictions for the accuracy KPI. */
export const ACCURATE_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.CONFIRMED,
  MATCH_STATUS.VERIFIED,
  MATCH_STATUS.RECOVERED,
];

/** Report states counted as "open cases". */
export const OPEN_CASE_STATUSES: readonly ReportStatus[] = [
  REPORT_STATUS.OPEN,
  REPORT_STATUS.MATCHED,
  REPORT_STATUS.IN_RECOVERY,
];

/** Recovery stages counted as a successful return. */
export const SUCCESSFUL_RECOVERY_STAGES: readonly RecoveryStage[] = [
  "ITEM_RETURNED",
  "CASE_CLOSED",
];

/** Most recent reports (per type) listed in the moderation table. */
export const ADMIN_REPORT_LIST_LIMIT = 250;
/** Accounts listed in user management (newest first). */
export const ADMIN_USER_LIST_LIMIT = 250;
/** Audit-trail entries shown in the console. */
export const ADMIN_AUDIT_LOG_LIMIT = 40;
/** Open flags and pending claims are bounded so one bad actor cannot bloat the payload. */
export const ADMIN_QUEUE_LIMIT = 100;
/** Weeks of history plotted in the recovery-trend chart. */
export const ADMIN_TREND_WEEKS = 6;
/** Location chart labels are truncated to keep the x-axis legible. */
export const ADMIN_CHART_LABEL_MAX = 18;

/** Hard cap on CSV export rows (per report type) to bound memory and response size. */
export const ADMIN_EXPORT_MAX_ROWS = 5000;
/** Download filename of the reports CSV. */
export const ADMIN_EXPORT_FILENAME = "lost-found-detective-reports.csv";

/** Rows per page in the console's report table. */
export const ADMIN_REPORTS_PAGE_SIZE = 6;
