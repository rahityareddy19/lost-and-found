import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonBody,
  parseSearchParams,
  withApiHandler,
} from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { computeWeightedMatch, type MatchableReport } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS, type MatchWeights } from "@/lib/agents/types";
import { matchListQuerySchema, matchTuningSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";
import { MATCH_SCOPE, type MatchScope } from "@/lib/constants";
import { isMatchOwner, isMatchParticipant, isStaff } from "@/lib/policy";
import { RECOVERY_CASE_SUMMARY_SELECT, VISIBLE_REPORT_FILTER } from "@/lib/match-service";

/** Upper bound on matches listed or re-scored per request. */
const MATCH_LIST_LIMIT = 100;

const MATCH_LIST_INCLUDE = {
  lostReport: { include: { campusLocation: true, images: true } },
  foundReport: { include: { campusLocation: true, images: true } },
  recoveryCase: { select: RECOVERY_CASE_SUMMARY_SELECT },
  verificationAttempts: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, score: true, outcome: true, createdAt: true },
  },
} satisfies Prisma.PotentialMatchInclude;

type MatchListRow = Prisma.PotentialMatchGetPayload<{ include: typeof MATCH_LIST_INCLUDE }>;

/** Only the fields the Matching Agent needs, with private attributes excluded. */
const SCORING_REPORT_SELECT = {
  id: true,
  title: true,
  category: true,
  description: true,
  brand: true,
  model: true,
  color: true,
  campusLocationId: true,
  aiKeywords: true,
  campusLocation: { select: { name: true, latitude: true, longitude: true } },
  images: {
    select: { aiTags: true, aiColor: true, aiCategory: true, aiBrand: true, visualVector: true },
  },
  attributes: { where: { isPrivate: false }, select: { key: true, value: true, isPrivate: true } },
} satisfies Prisma.LostReportSelect & Prisma.FoundReportSelect;

const MATCH_SCORING_SELECT = {
  id: true,
  lostReport: { select: { ...SCORING_REPORT_SELECT, distinctiveMarks: true, dateLost: true } },
  foundReport: { select: { ...SCORING_REPORT_SELECT, visibleDetails: true, dateFound: true } },
} satisfies Prisma.PotentialMatchSelect;

type ScoringRow = Prisma.PotentialMatchGetPayload<{ select: typeof MATCH_SCORING_SELECT }>;
type ScoringReport = Omit<ScoringRow["lostReport"], "distinctiveMarks" | "dateLost">;

/** `scope=all` is a staff privilege; everyone else is limited to their own matches. */
function resolveScope(user: CurrentUser, requested: MatchScope): MatchScope {
  return requested === MATCH_SCOPE.ALL && isStaff(user) ? MATCH_SCOPE.ALL : MATCH_SCOPE.MINE;
}

/** Visible (approved, not deleted) matches, narrowed to the caller's own unless scope is ALL. */
function buildMatchWhere(user: CurrentUser, scope: MatchScope): Prisma.PotentialMatchWhereInput {
  const visible: Prisma.PotentialMatchWhereInput = {
    lostReport: VISIBLE_REPORT_FILTER,
    foundReport: VISIBLE_REPORT_FILTER,
  };
  if (scope === MATCH_SCOPE.ALL) return visible;
  return {
    ...visible,
    OR: [{ lostReport: { userId: user.id } }, { foundReport: { userId: user.id } }],
  };
}

/**
 * Match view for the Match Center. Custody and handover details are gated by
 * the shared report serializer (participants and staff only).
 */
function serializeMatch(m: MatchListRow, user: CurrentUser) {
  const participant = isMatchParticipant(user, m);
  const access = { viewer: user, isMatchParticipant: participant };
  return {
    id: m.id,
    overallScore: m.overallScore,
    confidenceLabel: m.confidenceLabel,
    imageScore: m.imageScore,
    categoryScore: m.categoryScore,
    colorBrandScore: m.colorBrandScore,
    descriptionScore: m.descriptionScore,
    timeScore: m.timeScore,
    locationScore: m.locationScore,
    distinctiveScore: m.distinctiveScore,
    weights: safeJsonParse<MatchWeights>(m.weightsSnapshot, DEFAULT_MATCH_WEIGHTS),
    reasons: safeJsonParse<string[]>(m.reasons, []),
    explanationSummary: m.explanationSummary,
    status: m.status,
    isManualLink: m.isManualLink,
    canAct: participant || isStaff(user),
    isClaimant: isMatchOwner(user, m),
    lostReport: serializeReportPublic(
      m.lostReport,
      "LOST",
      {
        distinctiveMarks: m.lostReport.distinctiveMarks,
        date: m.lostReport.dateLost,
        time: m.lostReport.timeLost,
      },
      access
    ),
    foundReport: serializeReportPublic(
      m.foundReport,
      "FOUND",
      {
        visibleDetails: m.foundReport.visibleDetails,
        date: m.foundReport.dateFound,
        time: m.foundReport.timeFound,
        custodyLocation: m.foundReport.custodyLocation,
        handoverPreference: m.foundReport.handoverPreference,
      },
      access
    ),
    recoveryCase: m.recoveryCase,
    latestAttempt: m.verificationAttempts[0] ?? null,
    createdAt: m.createdAt,
  };
}

function toMatchable(
  report: ScoringReport,
  distinctiveText: string | null,
  date: Date
): MatchableReport {
  return {
    id: report.id,
    title: report.title,
    category: report.category,
    description: report.description,
    brand: report.brand,
    model: report.model,
    color: report.color,
    distinctiveText,
    date,
    latitude: report.campusLocation.latitude,
    longitude: report.campusLocation.longitude,
    campusLocationId: report.campusLocationId,
    campusLocationName: report.campusLocation.name,
    aiKeywords: report.aiKeywords,
    images: report.images,
    attributes: report.attributes,
  };
}

/**
 * Lists potential matches for the Match Center. Requires sign-in; students see
 * only matches they take part in, staff may pass `scope=all` for campus-wide.
 */
export const GET = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  const { scope: requested } = parseSearchParams(req, matchListQuerySchema);
  const scope = resolveScope(user, requested);

  const matches = await prisma.potentialMatch.findMany({
    where: buildMatchWhere(user, scope),
    include: MATCH_LIST_INCLUDE,
    orderBy: { overallScore: "desc" },
    take: MATCH_LIST_LIMIT,
  });

  return NextResponse.json({
    scope,
    matches: matches.map((m) => serializeMatch(m, user)),
  });
});

/**
 * What-if re-scoring with custom weights. Nothing is persisted; only the
 * caller's own matches (staff: all visible matches) are recalculated.
 */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  enforceRateLimit("matchTuning", user.id);
  const { weights } = await parseJsonBody(req, matchTuningSchema);

  const matches = await prisma.potentialMatch.findMany({
    where: buildMatchWhere(user, isStaff(user) ? MATCH_SCOPE.ALL : MATCH_SCOPE.MINE),
    select: MATCH_SCORING_SELECT,
    orderBy: { overallScore: "desc" },
    take: MATCH_LIST_LIMIT,
  });

  const recalculated = matches.map((m) => ({
    id: m.id,
    ...computeWeightedMatch(
      toMatchable(m.lostReport, m.lostReport.distinctiveMarks, m.lostReport.dateLost),
      toMatchable(m.foundReport, m.foundReport.visibleDetails, m.foundReport.dateFound),
      weights
    ),
  }));

  return NextResponse.json({ recalculated, weights });
});
