import type { PotentialMatch } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { generateReportCode } from "@/lib/utils";
import {
  AGENT_NAMES,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  CONFIDENCE_LABEL,
  MATCH_STATUS,
  MATCHABLE_REPORT_STATUSES,
  MODERATION_STATUS,
  NOTIFICATION_TYPE,
  REPORT_STATUS,
  type ReportKind,
} from "@/lib/constants";
import type { ClaimActionInput } from "@/lib/validation";
import { computeWeightedMatch } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  mapFoundToMatchable,
  mapLostToMatchable,
  recordAgentLog,
  type MatchableLostRow,
} from "@/lib/agents/workflow";
import {
  PUBLIC_REPORT_WHERE,
  REPORT_NOT_FOUND_MESSAGE,
  byIdOrCode,
  isOpenForResponses,
} from "./report-visibility";

/**
 * Item-page actions (`POST /api/reports/[id]/claim`):
 * - CLAIM on a found report: "This might be mine" — links (or creates) the
 *   claimant's lost report and opens private ownership verification.
 * - CLAIM on a lost report: "I found this item" — opens a safe chat with the owner.
 * - CONTACT on either: opens a privacy-safe conversation with the reporter.
 */

/** An explicit owner claim is treated as at least a POSSIBLE match. */
const CLAIM_MIN_OVERALL_SCORE = 62;
const MATCH_CENTER_PATH = "/matches";
const NOT_OPEN_MESSAGE = "This item is no longer open for claims or new inquiries.";
const OWN_REPORT_MESSAGES: Record<ReportKind, string> = {
  FOUND: "You cannot claim your own found-item report.",
  LOST: "This is your own lost-item report.",
};

const matchableInclude = { campusLocation: true, images: true, attributes: true } as const;

/** The signed-in user performing the action. */
export interface Claimant {
  id: string;
  name: string;
}

export type ClaimOutcome = { matchId: string; redirectTo: string } | { conversationId: string };

interface ConversationRequest {
  participantOneId: string;
  participantTwoId: string;
  recipientId: string;
  itemTitle: string;
  subject: string;
  openingMessage: string;
  notificationTitle: string;
  notificationMessage: string;
}

function verifyPath(matchId: string): string {
  return `/verify/${matchId}`;
}

function conversationPath(conversationId: string): string {
  return `/messages?c=${encodeURIComponent(conversationId)}`;
}

/**
 * Reuses an existing conversation between the two people about this item, or
 * starts one with a system message and notifies the report owner.
 */
async function findOrStartConversation(request: ConversationRequest): Promise<ClaimOutcome> {
  const { participantOneId, participantTwoId } = request;
  const existing = await prisma.conversation.findFirst({
    where: {
      OR: [
        { participantOneId, participantTwoId },
        { participantOneId: participantTwoId, participantTwoId: participantOneId },
      ],
      subject: { contains: request.itemTitle },
    },
    select: { id: true },
  });
  if (existing) return { conversationId: existing.id };

  const conversation = await prisma.conversation.create({
    data: {
      participantOneId,
      participantTwoId,
      subject: request.subject,
      messages: { create: { body: request.openingMessage, isSystem: true } },
    },
    select: { id: true },
  });

  await dispatchNotification({
    userId: request.recipientId,
    type: NOTIFICATION_TYPE.MESSAGE,
    title: request.notificationTitle,
    message: request.notificationMessage,
    linkUrl: conversationPath(conversation.id),
  });
  return { conversationId: conversation.id };
}

function findClaimableFoundReport(ref: string) {
  return prisma.foundReport.findFirst({
    where: { ...byIdOrCode(ref), ...PUBLIC_REPORT_WHERE },
    include: matchableInclude,
  });
}

type ClaimableFoundReport = NonNullable<Awaited<ReturnType<typeof findClaimableFoundReport>>>;

/** The claimant's most recent open lost report in the same category, or a new linked one. */
async function findOrCreateClaimLostReport(
  claimant: Claimant,
  found: ClaimableFoundReport,
  note: string | undefined
): Promise<MatchableLostRow> {
  const existing = await prisma.lostReport.findFirst({
    where: {
      userId: claimant.id,
      category: found.category,
      deletedAt: null,
      status: { in: [...MATCHABLE_REPORT_STATUSES] },
    },
    include: matchableInclude,
    orderBy: { createdAt: "desc" },
  });
  if (existing) return existing;

  return prisma.lostReport.create({
    data: {
      reportCode: generateReportCode("LST"),
      userId: claimant.id,
      institutionId: found.institutionId,
      campusLocationId: found.campusLocationId,
      title: `Claim: ${found.title}`,
      category: found.category,
      description:
        note || `Owner claim initiated for found report ${found.reportCode} (${found.title}).`,
      brand: found.brand,
      model: found.model,
      color: found.color,
      dateLost: found.dateFound,
      publicAreaLabel: found.publicAreaLabel,
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: `Auto-linked claim report for ${found.reportCode}.`,
    },
    include: matchableInclude,
  });
}

/** Creates the claim match in VERIFYING state, or returns the existing one (idempotent). */
async function upsertClaimMatch(
  lost: MatchableLostRow,
  found: ClaimableFoundReport
): Promise<PotentialMatch> {
  const breakdown = computeWeightedMatch(
    mapLostToMatchable(lost),
    mapFoundToMatchable(found),
    DEFAULT_MATCH_WEIGHTS
  );
  return prisma.potentialMatch.upsert({
    where: { lostReportId_foundReportId: { lostReportId: lost.id, foundReportId: found.id } },
    update: {},
    create: {
      lostReportId: lost.id,
      foundReportId: found.id,
      overallScore: Math.max(CLAIM_MIN_OVERALL_SCORE, breakdown.overallScore),
      confidenceLabel: CONFIDENCE_LABEL.POSSIBLE,
      imageScore: breakdown.imageScore,
      categoryScore: breakdown.categoryScore,
      colorBrandScore: breakdown.colorBrandScore,
      descriptionScore: breakdown.descriptionScore,
      timeScore: breakdown.timeScore,
      locationScore: breakdown.locationScore,
      distinctiveScore: breakdown.distinctiveScore,
      weightsSnapshot: JSON.stringify(DEFAULT_MATCH_WEIGHTS),
      reasons: JSON.stringify(["Owner claim initiated", ...breakdown.reasons]),
      explanationSummary: breakdown.explanationSummary,
      status: MATCH_STATUS.VERIFYING,
    },
  });
}

/** "This might be mine": binds a match and sends the claimant to private verification. */
async function claimFoundReport(
  claimant: Claimant,
  found: ClaimableFoundReport,
  note: string | undefined
): Promise<ClaimOutcome> {
  const lost = await findOrCreateClaimLostReport(claimant, found, note);
  const match = await upsertClaimMatch(lost, found);

  await ensureQuestionsForMatch(match.id, found);
  await dispatchNotification({
    userId: found.userId,
    type: NOTIFICATION_TYPE.VERIFICATION_REQUEST,
    title: `Ownership claim started for "${found.title}"`,
    message:
      "A campus user initiated ownership verification. Verification Agent is validating answers.",
    linkUrl: MATCH_CENTER_PATH,
    dedupeKey: `claim-${match.id}-${found.userId}`,
  });
  await recordAgentLog({
    actorId: claimant.id,
    agentName: AGENT_NAMES.VERIFICATION,
    action: AUDIT_ACTIONS.CLAIM_INITIATED,
    entityType: AUDIT_ENTITY_TYPES.POTENTIAL_MATCH,
    entityId: match.id,
    summary: `User initiated ownership verification claim on ${found.reportCode}.`,
  });

  return { matchId: match.id, redirectTo: verifyPath(match.id) };
}

async function respondToFoundReport(
  claimant: Claimant,
  found: ClaimableFoundReport,
  input: ClaimActionInput
): Promise<ClaimOutcome> {
  if (input.action === "CLAIM") return claimFoundReport(claimant, found, input.note);

  return findOrStartConversation({
    participantOneId: claimant.id,
    participantTwoId: found.userId,
    recipientId: found.userId,
    itemTitle: found.title,
    subject: `Inquiry: ${found.title}`,
    openingMessage:
      "Privacy-safe chat started. Personal contact details remain hidden. Please verify ownership before arranging handover.",
    notificationTitle: `New inquiry on "${found.title}"`,
    notificationMessage: `${claimant.name} sent a privacy-safe inquiry about the found item.`,
  });
}

async function respondToLostReport(
  claimant: Claimant,
  lost: { userId: string; title: string },
  input: ClaimActionInput
): Promise<ClaimOutcome> {
  const isInquiry = input.action === "CONTACT";

  return findOrStartConversation({
    participantOneId: lost.userId,
    participantTwoId: claimant.id,
    recipientId: lost.userId,
    itemTitle: lost.title,
    subject: isInquiry ? `Inquiry: ${lost.title}` : `Found Item Lead: ${lost.title}`,
    openingMessage: isInquiry
      ? "Privacy-safe chat opened. Personal phone/email stay hidden unless explicitly shared."
      : `${claimant.name} indicated they may have found "${lost.title}". Please verify unique details before handover at a Campus Safe Hub.`,
    notificationTitle: `Possible finder contacted you about "${lost.title}"`,
    notificationMessage: `${claimant.name} reached out via privacy-safe messaging.`,
  });
}

/** Nobody may act on their own report, and only OPEN/MATCHED reports accept actions. */
function assertCanRespond(
  claimant: Claimant,
  target: { userId: string; status: string },
  kind: ReportKind
): void {
  if (target.userId === claimant.id) throw badRequest(OWN_REPORT_MESSAGES[kind]);
  if (!isOpenForResponses(target)) throw conflict(NOT_OPEN_MESSAGE);
}

/**
 * Handles a claim or contact action on a report identified by id or report
 * code. Only approved, non-deleted reports that are still OPEN or MATCHED can
 * be acted on, and nobody can claim or contact their own report.
 */
export async function respondToReport(
  claimant: Claimant,
  ref: string,
  input: ClaimActionInput
): Promise<ClaimOutcome> {
  const [found, lost] = await Promise.all([
    findClaimableFoundReport(ref),
    prisma.lostReport.findFirst({
      where: { ...byIdOrCode(ref), ...PUBLIC_REPORT_WHERE },
      select: { userId: true, title: true, status: true },
    }),
  ]);

  const target = found ?? lost;
  if (!target) throw notFound(REPORT_NOT_FOUND_MESSAGE);
  assertCanRespond(claimant, target, found ? "FOUND" : "LOST");

  if (found) return respondToFoundReport(claimant, found, input);
  return respondToLostReport(claimant, target, input);
}
