/**
 * Client-side DTOs for the JSON API.
 *
 * These mirror what the route handlers serialise (see `serializeReportPublic`
 * in `src/lib/agents/workflow.ts` and the handlers under `src/app/api`). Dates
 * arrive as ISO strings because they travel through `JSON.stringify`. Fields
 * that the API may legitimately omit (or that are being hardened away for
 * privacy) are optional so callers handle their absence explicitly.
 */
import type { MatchWeights } from "@/lib/agents/types";
import type {
  ConfidenceLabel,
  MatchStatus,
  RecoveryStage,
  ReportKind,
  ReportStatus,
} from "@/lib/constants";

/** ISO-8601 timestamp string as produced by `JSON.stringify(Date)`. */
export type IsoDateString = string;

export interface ReportImageDto {
  id: string;
  url: string;
  fileName: string;
  aiTags: string[];
  aiColor?: string | null;
  aiSummary: string | null;
}

export interface CampusLocationDto {
  id: string;
  name: string;
  zone: string;
  isSafeHub?: boolean;
}

/** Public (privacy-safe) projection of a lost or found report. */
export interface PublicReportDto {
  id: string;
  type: ReportKind;
  reportCode: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  publicAreaLabel: string;
  status: ReportStatus;
  aiSummary: string | null;
  aiKeywords: string[];
  createdAt: IsoDateString;
  updatedAt?: IsoDateString;
  /** Whether the signed-in viewer submitted this report. */
  isOwner?: boolean;
  campusLocationId?: string;
  images: ReportImageDto[];
  distinctiveMarks: string | null;
  visibleDetails: string | null;
  date: IsoDateString;
  time: string | null;
  /** Only disclosed to the owner, match participants and staff; otherwise `null`. */
  custodyLocation: string | null;
  /** Only disclosed to the owner, match participants and staff; otherwise `null`. */
  handoverPreference: string | null;
  canDeliverToSecurity: boolean | null;
  rewardInfo: string | null;
}

/** Audit-log entry written by an AI agent or a user action. */
export interface AgentLogDto {
  id: string;
  agentName: string | null;
  summary: string;
  createdAt: IsoDateString;
}

/* ------------------------------------------------------------------------ */
/* GET /api/meta                                                             */
/* ------------------------------------------------------------------------ */

export interface LandingStatsDto {
  itemsReunited: number;
  activeReports: number;
  avgMatchTime: string;
  matchAccuracy: number;
}

export interface MetaResponse {
  locations: CampusLocationDto[];
  stats: LandingStatsDto;
}

/* ------------------------------------------------------------------------ */
/* GET /api/reports                                                          */
/* ------------------------------------------------------------------------ */

export interface BrowseItemDto extends PublicReportDto {
  bestMatchConfidence: number | null;
  bestMatchLabel: ConfidenceLabel | null;
  distanceMeters: number | null;
}

export interface BrowseResponse {
  items: BrowseItemDto[];
  total: number;
}

/* ------------------------------------------------------------------------ */
/* GET /api/reports/:id                                                      */
/* ------------------------------------------------------------------------ */

export interface ReportDetailItemDto extends PublicReportDto {
  reporterDisplayName: string;
  isOwner: boolean;
}

export interface ReportMatchSummaryDto {
  id: string;
  overallScore: number;
  confidenceLabel: ConfidenceLabel;
  status: MatchStatus;
  reasons: string[];
  explanationSummary: string;
  counterpart: PublicReportDto;
}

export interface ReportDetailResponse {
  item: ReportDetailItemDto;
  matches: ReportMatchSummaryDto[];
  related: PublicReportDto[];
  timeline: AgentLogDto[];
}

/** POST /api/reports/:id/claim */
export interface ClaimResponse {
  matchId?: string;
  redirectTo?: string;
  conversationId?: string;
}

/** POST /api/flags */
export interface FlagResponse {
  flag: { id: string };
}

/* ------------------------------------------------------------------------ */
/* /api/matches                                                              */
/* ------------------------------------------------------------------------ */

/** The seven explainable factor scores plus the weighted overall score. */
export interface MatchScoresDto {
  overallScore: number;
  confidenceLabel: ConfidenceLabel;
  imageScore: number;
  categoryScore: number;
  colorBrandScore: number;
  descriptionScore: number;
  timeScore: number;
  locationScore: number;
  distinctiveScore: number;
  reasons: string[];
  explanationSummary: string;
}

export interface RecoveryCaseRefDto {
  id: string;
  caseCode: string;
  stage: RecoveryStage;
}

export interface MatchDto extends MatchScoresDto {
  id: string;
  status: MatchStatus;
  weights?: MatchWeights;
  isManualLink?: boolean;
  /** Whether the signed-in user may confirm/reject this match. */
  canAct?: boolean;
  /** Whether the signed-in user owns the lost report (the claimant). */
  isClaimant?: boolean;
  lostReport: PublicReportDto;
  foundReport: PublicReportDto;
  recoveryCase: RecoveryCaseRefDto | null;
  createdAt?: IsoDateString;
}

export interface MatchesResponse {
  matches: MatchDto[];
}

export type MatchAction = "CONFIRM" | "REJECT" | "START_VERIFICATION" | "START_RECOVERY";

/** PATCH /api/matches/:id */
export interface MatchActionResponse {
  redirectTo?: string;
}

/** POST /api/matches (weight tuning) */
export interface RecalculateResponse {
  recalculated: Array<MatchScoresDto & { id: string }>;
  weights: MatchWeights;
}

/* ------------------------------------------------------------------------ */
/* GET /api/dashboard                                                        */
/* ------------------------------------------------------------------------ */

export interface DashboardSummaryDto {
  activeLost: number;
  foundReports: number;
  potentialMatches: number;
  successfulRecoveries: number;
}

export interface MatchAlertDto {
  id: string;
  overallScore: number;
  confidenceLabel: ConfidenceLabel;
  status: MatchStatus;
  reasons: string[];
  lostTitle: string;
  foundTitle: string;
  isUserOwner: boolean;
}

export interface DashboardRecoveryCaseDto {
  id: string;
  caseCode: string;
  stage: RecoveryStage;
  handoverLocation: string | null;
  match: {
    lostReport: { id?: string; title: string };
    foundReport: { id?: string; title: string };
  };
}

export interface DashboardResponse {
  summary: DashboardSummaryDto;
  recentReports: PublicReportDto[];
  matchAlerts: MatchAlertDto[];
  recoveryCases: DashboardRecoveryCaseDto[];
  aiActivity: AgentLogDto[];
}
