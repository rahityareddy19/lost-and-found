import { prisma } from "@/lib/prisma";
import { MATCH_STATUS, NOTIFICATION_TYPE, VERIFICATION_OUTCOME } from "@/lib/constants";
import { conflict, notFound } from "@/lib/errors";
import { dispatchNotification, ensureRecoveryCaseForMatch } from "@/lib/agents/workflow";
import { assertInInstitution } from "@/lib/admin/policy";
import {
  CLAIM_DECISIONS,
  REVIEWABLE_MATCH_STATUSES,
  type ADMIN_ACTIONS,
} from "@/lib/admin/constants";
import type { AdminActionHandler } from "./types";

const ALREADY_REVIEWED = "This claim has already been reviewed.";

const reviewableAttemptSelect = {
  id: true,
  matchId: true,
  claimantId: true,
  outcome: true,
  match: {
    select: {
      status: true,
      foundReport: { select: { title: true, institutionId: true } },
    },
  },
} as const;

/**
 * Applies the decision atomically. The conditional `updateMany` only matches
 * while the match is still MANUAL_REVIEW/VERIFYING, so two reviewers racing
 * (or a stale browser tab) cannot overwrite a RECOVERED or REJECTED match.
 */
async function applyClaimDecision(params: {
  attemptId: string;
  matchId: string;
  reviewerId: string;
  approved: boolean;
  reviewNotes: string;
}): Promise<void> {
  const { attemptId, matchId, reviewerId, approved, reviewNotes } = params;
  await prisma.$transaction(async (tx) => {
    const matchUpdate = await tx.potentialMatch.updateMany({
      where: { id: matchId, status: { in: [...REVIEWABLE_MATCH_STATUSES] } },
      data: { status: approved ? MATCH_STATUS.VERIFIED : MATCH_STATUS.REJECTED },
    });
    if (matchUpdate.count === 0) throw conflict(ALREADY_REVIEWED);

    const attemptUpdate = await tx.verificationAttempt.updateMany({
      where: { id: attemptId, outcome: VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW },
      data: {
        outcome: approved ? VERIFICATION_OUTCOME.VERIFIED : VERIFICATION_OUTCOME.NOT_VERIFIED,
        reviewedById: reviewerId,
        reviewNotes,
      },
    });
    if (attemptUpdate.count === 0) throw conflict(ALREADY_REVIEWED);
  });
}

function notifyClaimant(
  claimantId: string,
  itemTitle: string,
  approved: boolean
): Promise<unknown> {
  return dispatchNotification({
    userId: claimantId,
    type: NOTIFICATION_TYPE.VERIFICATION_RESULT,
    title: approved ? "Staff approved your ownership claim!" : "Staff declined ownership claim",
    message: approved
      ? `Campus staff approved your claim for "${itemTitle}". You may now schedule handover.`
      : `Campus staff could not confirm ownership for "${itemTitle}".`,
    linkUrl: approved ? "/recovery" : "/matches",
  });
}

/**
 * Approves or declines a claim the Verification Agent escalated for manual
 * review. Only acts while the match is still awaiting review.
 */
export const reviewClaim: AdminActionHandler<typeof ADMIN_ACTIONS.REVIEW_CLAIM> = async (
  input,
  actor
) => {
  const attempt = await prisma.verificationAttempt.findUnique({
    where: { id: input.attemptId },
    select: reviewableAttemptSelect,
  });
  if (!attempt) throw notFound("Verification attempt not found.");
  assertInInstitution(
    actor,
    [attempt.match.foundReport.institutionId],
    "Verification attempt not found."
  );

  const isAwaitingReview =
    attempt.outcome === VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW &&
    REVIEWABLE_MATCH_STATUSES.some((status) => status === attempt.match.status);
  if (!isAwaitingReview) throw conflict(ALREADY_REVIEWED);

  const approved = input.decision === CLAIM_DECISIONS.APPROVE;
  await applyClaimDecision({
    attemptId: attempt.id,
    matchId: attempt.matchId,
    reviewerId: actor.id,
    approved,
    reviewNotes:
      input.reviewNotes || (approved ? "Approved by campus staff" : "Declined by campus staff"),
  });

  if (approved) await ensureRecoveryCaseForMatch(attempt.matchId);
  await notifyClaimant(attempt.claimantId, attempt.match.foundReport.title, approved);

  return {
    entityId: attempt.id,
    audit: {
      action: approved ? "CLAIM_APPROVED" : "CLAIM_REJECTED",
      entityType: "VerificationAttempt",
      summary: `Staff ${actor.name} ${approved ? "approved" : "declined"} a manual-review claim for "${attempt.match.foundReport.title}".`,
      metadata: { matchId: attempt.matchId, decision: input.decision },
    },
  };
};
