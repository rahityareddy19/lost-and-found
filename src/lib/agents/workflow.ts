import type { AuditLog, Notification, PotentialMatch, RecoveryCase } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/policy";
import { generateReportCode, safeJsonParse } from "@/lib/utils";
import {
  AGENT_NAMES,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  MATCH_STATUS,
  MATCHABLE_REPORT_STATUSES,
  MODERATION_STATUS,
  NOTIFICATION_CHANNEL,
  NOTIFICATION_TYPE,
  RECOVERY_STAGE,
  type AgentName,
  type NotificationType,
  type RecoveryStage,
  type ReportKind,
} from "@/lib/constants";
import {
  computeWeightedMatch,
  generateVerificationQuestions,
  type MatchableReport,
} from "./intelligence";
import { DEFAULT_MATCH_WEIGHTS, type MatchScoreBreakdown, type MatchWeights } from "./types";

/** Matches scoring below this are treated as noise and not stored. */
const MIN_STORED_MATCH_SCORE = 35;
/** Matches at or above this score notify the people involved. */
const MATCH_NOTIFICATION_SCORE = 48;
/** Handover point recommended when an institution has no designated safe hub. */
const DEFAULT_HANDOVER_LOCATION = "Main Campus Security Desk";
/** Where match notifications send people. */
const MATCH_CENTER_PATH = "/matches";
/**
 * App-relative path: a single leading "/" that is not followed by another "/"
 * or "\" (browsers treat `//host` and `/\host` as external URLs).
 */
const INTERNAL_LINK_PATTERN = /^\/(?![/\\])/;

// ---------------------------------------------------------------------------
// Notification & audit agents
// ---------------------------------------------------------------------------

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Must be an app-relative path such as `/matches`; anything else is dropped. */
  linkUrl?: string;
  /** Prevents duplicate notifications for the same event and recipient. */
  dedupeKey?: string;
}

/**
 * Returns `linkUrl` only when it is an app-relative path, so notification
 * links can never become open redirects to external sites.
 */
export function toInternalLink(linkUrl: string | undefined): string | null {
  return linkUrl && INTERNAL_LINK_PATTERN.test(linkUrl) ? linkUrl : null;
}

/**
 * AGENT 5: NOTIFICATION AGENT.
 * Creates a deduplicated in-app notification and records the simulated
 * email/push delivery in the audit log.
 */
export async function dispatchNotification(input: NotificationInput): Promise<Notification> {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findFirst({
      where: { userId: input.userId, dedupeKey: input.dedupeKey },
    });
    if (existing) return existing;
  }

  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      linkUrl: toInternalLink(input.linkUrl),
      channel: NOTIFICATION_CHANNEL.IN_APP,
      dedupeKey: input.dedupeKey,
    },
  });

  await recordAgentLog({
    actorId: input.userId,
    agentName: AGENT_NAMES.NOTIFICATION,
    action: AUDIT_ACTIONS.NOTIFICATION_DISPATCHED,
    entityType: AUDIT_ENTITY_TYPES.NOTIFICATION,
    entityId: notification.id,
    summary: `Notification Agent alerted user (${input.type}): ${input.title}`,
    metadata: { channels: Object.values(NOTIFICATION_CHANNEL) },
  });

  return notification;
}

export interface AgentLogInput {
  actorId?: string | null;
  agentName: AgentName;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  /** Internal context for staff; never returned by public APIs. */
  metadata?: Record<string, unknown>;
}

/** Appends an entry to the audit log that powers agent activity timelines. */
export function recordAgentLog(input: AgentLogInput): Promise<AuditLog> {
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      agentName: input.agentName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    },
  });
}

// ---------------------------------------------------------------------------
// Matching agent
// ---------------------------------------------------------------------------

interface MatchableImageRow {
  aiTags: string | null;
  aiColor: string | null;
  aiCategory: string | null;
  aiBrand: string | null;
  visualVector: string | null;
}

interface MatchableRowBase {
  id: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  campusLocationId: string;
  campusLocation: { name: string; latitude: number; longitude: number };
  aiKeywords: string | null;
  images: MatchableImageRow[];
  attributes: Array<{ key: string; value: string; isPrivate: boolean }>;
}

export interface MatchableLostRow extends MatchableRowBase {
  distinctiveMarks: string | null;
  dateLost: Date;
}

export interface MatchableFoundRow extends MatchableRowBase {
  visibleDetails: string | null;
  dateFound: Date;
}

/** Fields the Verification Agent needs to write private ownership questions. */
export interface VerificationSource {
  category: string;
  privateVerification: string;
  visibleDetails: string | null;
  locationDetails: string | null;
  title: string;
}

function toMatchableBase(row: MatchableRowBase): Omit<MatchableReport, "distinctiveText" | "date"> {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    brand: row.brand,
    model: row.model,
    color: row.color,
    latitude: row.campusLocation.latitude,
    longitude: row.campusLocation.longitude,
    campusLocationId: row.campusLocationId,
    campusLocationName: row.campusLocation.name,
    aiKeywords: row.aiKeywords,
    images: row.images,
    attributes: row.attributes,
  };
}

/** Normalises a lost report into the shape scored by the Matching Agent. */
export function mapLostToMatchable(lost: MatchableLostRow): MatchableReport {
  return { ...toMatchableBase(lost), distinctiveText: lost.distinctiveMarks, date: lost.dateLost };
}

/** Normalises a found report into the shape scored by the Matching Agent. */
export function mapFoundToMatchable(found: MatchableFoundRow): MatchableReport {
  return {
    ...toMatchableBase(found),
    distinctiveText: found.visibleDetails,
    date: found.dateFound,
  };
}

const matchableInclude = { campusLocation: true, images: true, attributes: true } as const;

/** Approved, live reports of other users that can still be matched. */
function matchCandidateWhere(excludeUserId: string): {
  status: { in: string[] };
  moderationStatus: string;
  deletedAt: null;
  userId: { not: string };
} {
  return {
    status: { in: [...MATCHABLE_REPORT_STATUSES] },
    moderationStatus: MODERATION_STATUS.APPROVED,
    deletedAt: null,
    userId: { not: excludeUserId },
  };
}

function buildMatchScoreData(
  breakdown: MatchScoreBreakdown,
  weights: MatchWeights
): Omit<MatchScoreBreakdown, "reasons"> & { weightsSnapshot: string; reasons: string } {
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
    weightsSnapshot: JSON.stringify(weights),
    reasons: JSON.stringify(breakdown.reasons),
    explanationSummary: breakdown.explanationSummary,
  };
}

/** Creates or refreshes the scored match and makes sure it has verification questions. */
async function persistMatch(
  lostReportId: string,
  found: { id: string } & VerificationSource,
  breakdown: MatchScoreBreakdown,
  weights: MatchWeights
): Promise<PotentialMatch> {
  const scoreData = buildMatchScoreData(breakdown, weights);
  const match = await prisma.potentialMatch.upsert({
    where: { lostReportId_foundReportId: { lostReportId, foundReportId: found.id } },
    update: scoreData,
    create: {
      lostReportId,
      foundReportId: found.id,
      ...scoreData,
      status: MATCH_STATUS.PENDING,
    },
  });
  await ensureQuestionsForMatch(match.id, found);
  return match;
}

async function matchNewLostReport(
  reportId: string,
  weights: MatchWeights
): Promise<PotentialMatch[]> {
  const lost = await prisma.lostReport.findUnique({
    where: { id: reportId },
    include: matchableInclude,
  });
  if (!lost) return [];

  const candidates = await prisma.foundReport.findMany({
    where: matchCandidateWhere(lost.userId),
    include: matchableInclude,
  });

  const lostMatchable = mapLostToMatchable(lost);
  const created: PotentialMatch[] = [];
  for (const found of candidates) {
    const breakdown = computeWeightedMatch(lostMatchable, mapFoundToMatchable(found), weights);
    if (breakdown.overallScore < MIN_STORED_MATCH_SCORE) continue;

    const match = await persistMatch(lost.id, found, breakdown, weights);
    created.push(match);
    if (breakdown.overallScore < MATCH_NOTIFICATION_SCORE) continue;

    await dispatchNotification({
      userId: lost.userId,
      type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
      title: `Potential match found (${breakdown.overallScore}%)`,
      message: `AI-assisted match between your "${lost.title}" and found "${found.title}". Verify ownership to proceed.`,
      linkUrl: MATCH_CENTER_PATH,
      dedupeKey: `match-${match.id}-${lost.userId}`,
    });
    await dispatchNotification({
      userId: found.userId,
      type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
      title: `Possible owner match (${breakdown.overallScore}%)`,
      message: `Your found "${found.title}" may match a lost report "${lost.title}".`,
      linkUrl: MATCH_CENTER_PATH,
      dedupeKey: `match-${match.id}-${found.userId}`,
    });
  }

  await recordAgentLog({
    actorId: lost.userId,
    agentName: AGENT_NAMES.MATCHING,
    action: AUDIT_ACTIONS.MATCH_SCAN_COMPLETED,
    entityType: AUDIT_ENTITY_TYPES.LOST_REPORT,
    entityId: lost.id,
    summary: `Matching Agent found ${created.length} possible found-item report(s) for "${lost.title}".`,
  });
  return created;
}

async function matchNewFoundReport(
  reportId: string,
  weights: MatchWeights
): Promise<PotentialMatch[]> {
  const found = await prisma.foundReport.findUnique({
    where: { id: reportId },
    include: matchableInclude,
  });
  if (!found) return [];

  const candidates = await prisma.lostReport.findMany({
    where: matchCandidateWhere(found.userId),
    include: matchableInclude,
  });

  const foundMatchable = mapFoundToMatchable(found);
  const created: PotentialMatch[] = [];
  for (const lost of candidates) {
    const breakdown = computeWeightedMatch(mapLostToMatchable(lost), foundMatchable, weights);
    if (breakdown.overallScore < MIN_STORED_MATCH_SCORE) continue;

    const match = await persistMatch(lost.id, found, breakdown, weights);
    created.push(match);
    if (breakdown.overallScore < MATCH_NOTIFICATION_SCORE) continue;

    await dispatchNotification({
      userId: lost.userId,
      type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
      title: `New found-item match (${breakdown.overallScore}%)`,
      message: `A newly reported "${found.title}" may match your lost "${lost.title}".`,
      linkUrl: MATCH_CENTER_PATH,
      dedupeKey: `match-${match.id}-${lost.userId}`,
    });
  }

  await recordAgentLog({
    actorId: found.userId,
    agentName: AGENT_NAMES.MATCHING,
    action: AUDIT_ACTIONS.MATCH_SCAN_COMPLETED,
    entityType: AUDIT_ENTITY_TYPES.FOUND_REPORT,
    entityId: found.id,
    summary: `Matching Agent found ${created.length} possible lost-item report(s) for "${found.title}".`,
  });
  return created;
}

/**
 * AGENT 3: MATCHING AGENT.
 * Scores a newly submitted report against approved, open reports of the
 * opposite kind, stores matches above the noise floor and notifies the people
 * involved in strong ones.
 */
export function runMatchingPipelineForReport(
  type: ReportKind,
  reportId: string,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): Promise<PotentialMatch[]> {
  return type === "LOST"
    ? matchNewLostReport(reportId, weights)
    : matchNewFoundReport(reportId, weights);
}

// ---------------------------------------------------------------------------
// Verification & recovery agents
// ---------------------------------------------------------------------------

/**
 * AGENT 4: VERIFICATION AGENT.
 * Generates private ownership questions for a match (idempotent). Expected
 * answers are stored server-side only and never returned to claimants.
 */
export async function ensureQuestionsForMatch(
  matchId: string,
  found: VerificationSource
): Promise<void> {
  const existing = await prisma.verificationQuestion.count({ where: { matchId } });
  if (existing > 0) return;

  const generated = generateVerificationQuestions({
    category: found.category,
    privateVerification: found.privateVerification,
    visibleDetails: found.visibleDetails,
    locationDetails: found.locationDetails,
    title: found.title,
  });

  await prisma.verificationQuestion.createMany({
    data: generated.map((question, index) => ({
      matchId,
      questionText: question.questionText,
      expectedKeywords: JSON.stringify(question.expectedKeywords),
      hint: question.hint,
      orderIndex: index,
    })),
  });

  await recordAgentLog({
    agentName: AGENT_NAMES.VERIFICATION,
    action: AUDIT_ACTIONS.QUESTIONS_GENERATED,
    entityType: AUDIT_ENTITY_TYPES.POTENTIAL_MATCH,
    entityId: matchId,
    summary: `Verification Agent generated ${generated.length} private ownership question(s).`,
  });
}

/** Recovery stage a new case starts in, derived from how far the match has progressed. */
function initialRecoveryStage(matchStatus: string): RecoveryStage {
  if (matchStatus === MATCH_STATUS.VERIFIED) return RECOVERY_STAGE.OWNERSHIP_VERIFIED;
  if (matchStatus === MATCH_STATUS.VERIFYING || matchStatus === MATCH_STATUS.MANUAL_REVIEW) {
    return RECOVERY_STAGE.VERIFICATION_PENDING;
  }
  return RECOVERY_STAGE.MATCH_IDENTIFIED;
}

/**
 * AGENT 6: RECOVERY COORDINATOR AGENT.
 * Opens (once) the recovery case for a match and recommends the institution's
 * safe hub for handover. Returns null when the match does not exist.
 */
export async function ensureRecoveryCaseForMatch(matchId: string): Promise<RecoveryCase | null> {
  const existing = await prisma.recoveryCase.findUnique({ where: { matchId } });
  if (existing) return existing;

  const match = await prisma.potentialMatch.findUnique({
    where: { id: matchId },
    select: {
      status: true,
      lostReport: { select: { userId: true, institutionId: true } },
      foundReport: { select: { userId: true } },
    },
  });
  if (!match) return null;

  const safeHub = await prisma.campusLocation.findFirst({
    where: { institutionId: match.lostReport.institutionId, isSafeHub: true, isActive: true },
    select: { name: true },
  });

  const recoveryCase = await prisma.recoveryCase.create({
    data: {
      caseCode: generateReportCode("REC"),
      matchId,
      ownerId: match.lostReport.userId,
      finderId: match.foundReport.userId,
      stage: initialRecoveryStage(match.status),
      handoverLocation: safeHub?.name ?? DEFAULT_HANDOVER_LOCATION,
    },
  });

  await recordAgentLog({
    agentName: AGENT_NAMES.RECOVERY,
    action: AUDIT_ACTIONS.RECOVERY_CASE_CREATED,
    entityType: AUDIT_ENTITY_TYPES.RECOVERY_CASE,
    entityId: recoveryCase.id,
    summary: `Recovery Coordinator Agent opened case ${recoveryCase.caseCode} and recommended safe hub "${recoveryCase.handoverLocation}".`,
  });

  return recoveryCase;
}

// ---------------------------------------------------------------------------
// Public serializer
// ---------------------------------------------------------------------------

/** The signed-in user looking at a report (null/undefined for anonymous visitors). */
export interface ReportViewer {
  id: string;
  role: string;
}

/** Who is viewing, used to decide which restricted fields may be included. */
export interface ReportAccess {
  viewer?: ReportViewer | null;
  /** True when the viewer is the owner or finder in a match involving this report. */
  isMatchParticipant?: boolean;
}

export interface PublicCampusLocation {
  id: string;
  name: string;
  zone: string;
  mapX: number;
  mapY: number;
  latitude: number;
  longitude: number;
  isSafeHub: boolean;
}

export interface SerializableReport {
  id: string;
  reportCode: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  publicAreaLabel: string;
  status: string;
  moderationStatus: string;
  aiSummary: string | null;
  aiKeywords: string | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  campusLocationId: string;
  campusLocation: PublicCampusLocation;
  images: Array<{
    id: string;
    url: string;
    fileName: string;
    aiTags: string | null;
    aiColor: string | null;
    aiSummary: string | null;
  }>;
}

/** Kind-specific public fields; handover details are additionally gated by `ReportAccess`. */
export interface ReportExtras {
  distinctiveMarks?: string | null;
  visibleDetails?: string | null;
  date?: Date;
  time?: string | null;
  custodyLocation?: string;
  handoverPreference?: string;
  canDeliverToSecurity?: boolean;
  rewardInfo?: string | null;
}

export interface PublicReport {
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
  status: string;
  moderationStatus: string;
  aiSummary: string | null;
  aiKeywords: string[];
  createdAt: Date;
  updatedAt: Date;
  /** Whether the viewer submitted this report (replaces the raw `userId`). */
  isOwner: boolean;
  campusLocationId: string;
  campusLocation: PublicCampusLocation;
  images: Array<{
    id: string;
    url: string;
    fileName: string;
    aiTags: string[];
    aiColor: string | null;
    aiSummary: string | null;
  }>;
  distinctiveMarks: string | null;
  visibleDetails: string | null;
  date: Date;
  time: string | null;
  /** Only for the owner, match participants and staff; null otherwise. */
  custodyLocation: string | null;
  /** Only for the owner, match participants and staff; null otherwise. */
  handoverPreference: string | null;
  canDeliverToSecurity: boolean | null;
  rewardInfo: string | null;
}

function pickPublicLocation(location: PublicCampusLocation): PublicCampusLocation {
  return {
    id: location.id,
    name: location.name,
    zone: location.zone,
    mapX: location.mapX,
    mapY: location.mapY,
    latitude: location.latitude,
    longitude: location.longitude,
    isSafeHub: location.isSafeHub,
  };
}

/** Owner, match participants and campus staff may see where an item is held and how it is handed over. */
function canSeeHandoverDetails(report: SerializableReport, access: ReportAccess): boolean {
  const viewer = access.viewer ?? null;
  return (
    (viewer !== null && viewer.id === report.userId) ||
    access.isMatchParticipant === true ||
    isStaff(viewer)
  );
}

/**
 * Serializes a report for API responses. Private fields (owner id, private
 * verification answers, exact location details) are never included, and
 * custody/handover details are only included for the owner, match
 * participants and staff.
 *
 * `access` defaults to an anonymous viewer, so callers that omit it get the
 * most restrictive (public) projection.
 */
export function serializeReportPublic(
  report: SerializableReport,
  type: ReportKind,
  extras: ReportExtras = {},
  access: ReportAccess = {}
): PublicReport {
  const viewer = access.viewer ?? null;
  const showHandover = canSeeHandoverDetails(report, access);
  return {
    id: report.id,
    type,
    reportCode: report.reportCode,
    title: report.title,
    category: report.category,
    description: report.description,
    brand: report.brand,
    model: report.model,
    color: report.color,
    publicAreaLabel: report.publicAreaLabel,
    status: report.status,
    moderationStatus: report.moderationStatus,
    aiSummary: report.aiSummary,
    aiKeywords: safeJsonParse<string[]>(report.aiKeywords, []),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    isOwner: viewer !== null && viewer.id === report.userId,
    campusLocationId: report.campusLocationId,
    campusLocation: pickPublicLocation(report.campusLocation),
    images: report.images.map((img) => ({
      id: img.id,
      url: img.url,
      fileName: img.fileName,
      aiTags: safeJsonParse<string[]>(img.aiTags, []),
      aiColor: img.aiColor,
      aiSummary: img.aiSummary,
    })),
    distinctiveMarks: extras.distinctiveMarks ?? null,
    visibleDetails: extras.visibleDetails ?? null,
    date: extras.date ?? report.createdAt,
    time: extras.time ?? null,
    custodyLocation: showHandover ? (extras.custodyLocation ?? null) : null,
    handoverPreference: showHandover ? (extras.handoverPreference ?? null) : null,
    canDeliverToSecurity: extras.canDeliverToSecurity ?? null,
    rewardInfo: extras.rewardInfo ?? null,
  };
}
