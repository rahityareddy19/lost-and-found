/**
 * Wire types for the staff/admin console. Shared by the API routes under
 * `src/app/api/admin/**` and the client page under `src/app/admin/**` so both
 * ends of the contract are checked by the compiler. Dates are ISO strings
 * because they cross the JSON boundary.
 */
import type { AdminActionName } from "@/lib/admin/constants";
import type { ReportKind, Role } from "@/lib/constants";

/** Headline numbers shown in the KPI strip. */
export interface AdminKpis {
  totalReports: number;
  openCases: number;
  successfulRecoveries: number;
  pendingClaims: number;
  suspiciousActivity: number;
  /** Percentage of AI matches later confirmed; null until any match exists. */
  matchAccuracy: number | null;
}

/** Lost vs found report counts for one item category. */
export interface CategoryDatum {
  category: string;
  lost: number;
  found: number;
  total: number;
}

/** Report count for one campus location. */
export interface LocationDatum {
  /** Truncated label for the chart axis. */
  location: string;
  fullLocation: string;
  count: number;
}

/** Matches created and recoveries completed in one week. */
export interface TrendDatum {
  /** Human label for the week bucket, e.g. "Nov 30". */
  week: string;
  matched: number;
  recovered: number;
}

/** Series for the three analytics charts. */
export interface AdminCharts {
  reportsByCategory: CategoryDatum[];
  reportsByLocation: LocationDatum[];
  recoveryTrends: TrendDatum[];
}

/** One row of the moderation table (lost and found reports combined). */
export interface AdminReportRow {
  id: string;
  type: ReportKind;
  reportCode: string;
  title: string;
  category: string;
  status: string;
  moderationStatus: string;
  locationName: string;
  reporterName: string;
  createdAt: string;
}

/** One verification question paired with the claimant's answer. */
export interface ClaimAnswer {
  question: string;
  answer: string;
}

/**
 * A verification attempt escalated to manual review. `privateVerification`
 * is the finder's sealed reference; it is only ever sent to staff through the
 * staff-only overview route because a human must compare it with the
 * claimant's answers to adjudicate the claim.
 */
export interface AdminClaimReview {
  id: string;
  score: number;
  outcome: string;
  aiEvaluation: string;
  answers: ClaimAnswer[];
  createdAt: string;
  claimantName: string;
  lostReport: { title: string; reportCode: string };
  foundReport: { title: string; reportCode: string; privateVerification: string };
}

/** A safety flag raised against a report. */
export interface AdminFlag {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporterName: string;
  target: { title: string; reportCode: string } | null;
}

/** A campus location or safe handover hub. */
export interface AdminLocation {
  id: string;
  name: string;
  buildingCode: string | null;
  zone: string;
  isSafeHub: boolean;
  isActive: boolean;
}

/** Account row for user management; emails appear only here. */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isSuspended: boolean;
  isDemo: boolean;
  createdAt: string;
}

/** One audit-trail entry (no actor emails). */
export interface AdminAuditLog {
  id: string;
  agentName: string | null;
  action: string;
  summary: string;
  createdAt: string;
}

/** Response of `GET /api/admin/overview`. */
export interface AdminOverview {
  /** Institution the data is scoped to; null means campus-wide (no institution on the account). */
  scope: { institutionId: string; institutionName: string } | null;
  /** Whether the viewer may change roles and suspensions (ADMIN only). */
  canManageUsers: boolean;
  kpis: AdminKpis;
  charts: AdminCharts;
  reports: AdminReportRow[];
  pendingClaims: AdminClaimReview[];
  flags: AdminFlag[];
  locations: AdminLocation[];
  /** Empty unless `canManageUsers`. */
  users: AdminUser[];
  auditLogs: AdminAuditLog[];
}

/** Response of `POST /api/admin/action`. */
export interface AdminActionResponse {
  ok: true;
  action: AdminActionName;
  entityId: string;
}
