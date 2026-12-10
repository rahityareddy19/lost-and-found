import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MATCH_STATUS, NOTIFICATION_TYPE } from "@/lib/constants";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { dispatchNotification } from "@/lib/agents/workflow";
import { computeWeightedMatch, type MatchableReport } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS, type MatchScoreBreakdown } from "@/lib/agents/types";
import { assertInInstitution } from "@/lib/admin/policy";
import { RELINKABLE_MATCH_STATUSES, type ADMIN_ACTIONS } from "@/lib/admin/constants";
import type { AdminActionHandler } from "./types";

/** Fields every report contributes to the Matching Agent, regardless of type. */
const matchableSelect = {
  id: true,
  userId: true,
  institutionId: true,
  deletedAt: true,
  title: true,
  category: true,
  description: true,
  brand: true,
  model: true,
  color: true,
  aiKeywords: true,
  campusLocationId: true,
  campusLocation: { select: { name: true, latitude: true, longitude: true } },
  images: {
    select: { aiTags: true, aiColor: true, aiCategory: true, aiBrand: true, visualVector: true },
  },
  attributes: { select: { key: true, value: true, isPrivate: true } },
} as const;

/** Shape shared by lost and found rows loaded with `matchableSelect`. */
type MatchableRow = Prisma.LostReportGetPayload<{ select: typeof matchableSelect }>;

function loadReports(lostReportId: string, foundReportId: string) {
  return Promise.all([
    prisma.lostReport.findUnique({
      where: { id: lostReportId },
      select: { ...matchableSelect, distinctiveMarks: true, dateLost: true },
    }),
    prisma.foundReport.findUnique({
      where: { id: foundReportId },
      select: { ...matchableSelect, visibleDetails: true, dateFound: true },
    }),
  ]);
}

function toMatchable(
  report: MatchableRow,
  date: Date,
  distinctiveText: string | null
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

function scoreFields(breakdown: MatchScoreBreakdown): {
  overallScore: number;
  confidenceLabel: string;
  imageScore: number;
  categoryScore: number;
  colorBrandScore: number;
  descriptionScore: number;
  timeScore: number;
  locationScore: number;
  distinctiveScore: number;
} {
  return {
    overallScore: breakdown.overallScore,
    confidenceLabel: breakdown.confidenceLabel,
    imageScore: breakdown.imageScore,
    categoryScore: breakdown.categoryScore,
    colorBrandScore: breakdown.colorBrandScore,
    descriptionScore: breakdown.descriptionScore,
    timeScore: breakdown.timeScore,
    locationScore: breakdown.locationScore,
    distinctiveScore: breakdown.distinctiveScore,
  };
}

/**
 * Creates (or re-opens) a staff-curated match between a lost and a found
 * report of the same institution and alerts the owner. A link that is
 * already being verified or recovered is never reset.
 */
export const manualMatch: AdminActionHandler<typeof ADMIN_ACTIONS.MANUAL_MATCH> = async (
  input,
  actor
) => {
  const [lost, found] = await loadReports(input.lostReportId, input.foundReportId);
  if (!lost || !found || lost.deletedAt || found.deletedAt) {
    throw notFound("Both reports must exist.");
  }
  assertInInstitution(actor, [lost.institutionId], "Both reports must exist.");
  if (lost.institutionId !== found.institutionId) {
    throw badRequest("Reports must belong to the same institution.");
  }

  const pairKey = { lostReportId: lost.id, foundReportId: found.id };
  const existing = await prisma.potentialMatch.findUnique({
    where: { lostReportId_foundReportId: pairKey },
    select: { id: true, status: true },
  });
  if (existing && !RELINKABLE_MATCH_STATUSES.some((status) => status === existing.status)) {
    throw conflict(`These reports are already linked (status: ${existing.status}).`);
  }

  const breakdown = computeWeightedMatch(
    toMatchable(lost, lost.dateLost, lost.distinctiveMarks),
    toMatchable(found, found.dateFound, found.visibleDetails),
    DEFAULT_MATCH_WEIGHTS
  );
  const match = await prisma.potentialMatch.upsert({
    where: { lostReportId_foundReportId: pairKey },
    update: { isManualLink: true, status: MATCH_STATUS.PENDING },
    create: {
      ...pairKey,
      ...scoreFields(breakdown),
      weightsSnapshot: JSON.stringify(DEFAULT_MATCH_WEIGHTS),
      reasons: JSON.stringify(["Staff manually linked", ...breakdown.reasons]),
      explanationSummary: `Manually linked by ${actor.name}. ${breakdown.explanationSummary}`,
      isManualLink: true,
    },
    select: { id: true },
  });

  await dispatchNotification({
    userId: lost.userId,
    type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
    title: "Staff suggested a potential match",
    message: `Campus staff connected your "${lost.title}" with "${found.title}".`,
    linkUrl: `/verify/${match.id}`,
  });

  return {
    entityId: match.id,
    audit: {
      action: "MANUAL_MATCH_LINKED",
      entityType: "PotentialMatch",
      summary: `Staff ${actor.name} manually linked "${lost.title}" with "${found.title}".`,
      metadata: { ...pairKey, overallScore: breakdown.overallScore },
    },
  };
};
