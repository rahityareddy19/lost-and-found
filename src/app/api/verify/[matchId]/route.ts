import { NextResponse } from "next/server";
import type { Prisma, RecoveryCase, VerificationAttempt } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { HttpError, enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { badRequest, conflict, forbidden, notFound } from "@/lib/errors";
import { idSchema, verificationSubmitSchema } from "@/lib/validation";
import { evaluateVerificationAnswers } from "@/lib/agents/intelligence";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  ensureRecoveryCaseForMatch,
  recordAgentLog,
  serializeReportPublic,
} from "@/lib/agents/workflow";
import {
  AGENT_NAMES,
  NOTIFICATION_TYPE,
  VERIFICATION_OUTCOME,
  type VerificationOutcome,
} from "@/lib/constants";
import {
  canViewMatch,
  isMatchFinder,
  isMatchOwner,
  isMatchParticipant,
  isStaff,
} from "@/lib/policy";
import {
  VERIFIABLE_MATCH_STATUSES,
  canAttemptVerification,
  getMatchStatusAfterVerification,
} from "@/lib/state-machines";
import {
  RECOVERY_CASE_SUMMARY_SELECT,
  ensureMatchConversation,
  notifyStaff,
  transitionMatchStatus,
} from "@/lib/match-service";
import { safeJsonParse } from "@/lib/utils";

interface VerifyRouteContext {
  params: Promise<{ matchId: string }>;
}

const HTTP_TOO_MANY_REQUESTS = 429;
/** Most recent attempts shown in the verification history. */
const ATTEMPT_HISTORY_LIMIT = 20;
const VERIFICATION_LIMIT_MESSAGE =
  "Maximum verification attempts reached for security. Please try again later or request staff review.";

/** Question fields safe for clients: `expectedKeywords` is NEVER returned. */
const SAFE_QUESTION_SELECT = {
  id: true,
  questionText: true,
  hint: true,
  orderIndex: true,
} satisfies Prisma.VerificationQuestionSelect;

const ATTEMPT_SELECT = {
  id: true,
  score: true,
  outcome: true,
  aiEvaluation: true,
  reviewNotes: true,
  createdAt: true,
} satisfies Prisma.VerificationAttemptSelect;

/** Finder fields the Verification Agent needs to (re)generate questions. */
const QUESTION_SOURCE_SELECT = {
  userId: true,
  title: true,
  category: true,
  privateVerification: true,
  visibleDetails: true,
  locationDetails: true,
} satisfies Prisma.FoundReportSelect;

const SUBMIT_INCLUDE = {
  lostReport: { select: { userId: true, title: true } },
  foundReport: { select: QUESTION_SOURCE_SELECT },
  verificationQuestions: { select: { id: true, expectedKeywords: true } },
} satisfies Prisma.PotentialMatchInclude;

type SubmitMatch = Prisma.PotentialMatchGetPayload<{ include: typeof SUBMIT_INCLUDE }>;

const CLAIMANT_TITLES: Record<VerificationOutcome, string> = {
  [VERIFICATION_OUTCOME.VERIFIED]: "Ownership verified!",
  [VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW]: "Verification sent for staff review",
  [VERIFICATION_OUTCOME.NOT_VERIFIED]: "Verification not confirmed",
};

function buildViewInclude(user: CurrentUser) {
  return {
    lostReport: { include: { campusLocation: true, images: true } },
    foundReport: { include: { campusLocation: true, images: true } },
    verificationQuestions: { orderBy: { orderIndex: "asc" }, select: SAFE_QUESTION_SELECT },
    // Claimants see their own attempts; staff see every attempt for review.
    verificationAttempts: {
      where: isStaff(user) ? {} : { claimantId: user.id },
      orderBy: { createdAt: "desc" },
      take: ATTEMPT_HISTORY_LIMIT,
      select: ATTEMPT_SELECT,
    },
    recoveryCase: { select: RECOVERY_CASE_SUMMARY_SELECT },
  } satisfies Prisma.PotentialMatchInclude;
}

/**
 * Verification challenge for a match: safe question text, the caller's
 * attempt history and whether they may submit. Participants and staff only.
 */
export const GET = withApiHandler<VerifyRouteContext>(
  async (_req: Request, ctx: VerifyRouteContext): Promise<Response> => {
    const user = await requireUser();
    const matchId = idSchema.parse((await ctx.params).matchId);

    const match = await prisma.potentialMatch.findUnique({
      where: { id: matchId },
      include: buildViewInclude(user),
    });
    if (!match) throw notFound("Match not found.");
    if (!canViewMatch(user, match)) throw forbidden("You do not have access to this match.");

    let questions = match.verificationQuestions;
    if (questions.length === 0) {
      await ensureQuestionsForMatch(match.id, match.foundReport);
      questions = await prisma.verificationQuestion.findMany({
        where: { matchId },
        orderBy: { orderIndex: "asc" },
        select: SAFE_QUESTION_SELECT,
      });
    }

    const access = { viewer: user, isMatchParticipant: isMatchParticipant(user, match) };
    return NextResponse.json({
      match: {
        id: match.id,
        overallScore: match.overallScore,
        confidenceLabel: match.confidenceLabel,
        status: match.status,
        reasons: safeJsonParse<string[]>(match.reasons, []),
        lostReport: serializeReportPublic(
          match.lostReport,
          "LOST",
          { date: match.lostReport.dateLost },
          access
        ),
        // The serializer withholds custody details from anyone but participants and staff.
        foundReport: serializeReportPublic(
          match.foundReport,
          "FOUND",
          { date: match.foundReport.dateFound, custodyLocation: match.foundReport.custodyLocation },
          access
        ),
        recoveryCase: match.recoveryCase,
      },
      questions,
      attempts: match.verificationAttempts,
      canSubmit: isMatchOwner(user, match) && canAttemptVerification(match.status),
    });
  }
);

/** Only the lost-report owner may answer, and only while the match is undecided. */
function assertCanSubmit(user: CurrentUser, match: SubmitMatch): void {
  if (isMatchFinder(user, match)) {
    throw forbidden("The finder cannot verify ownership of their own found report.");
  }
  if (!isMatchOwner(user, match)) {
    throw forbidden(
      "Only the person who reported this item lost can answer its verification questions."
    );
  }
  if (!canAttemptVerification(match.status)) {
    throw conflict(
      `This match is ${match.status.toLowerCase()}; no further verification attempts are accepted.`
    );
  }
}

/**
 * Per-claimant and global per-match budgets. Applied after the ownership
 * check so outsiders cannot exhaust the owner's attempts.
 */
async function enforceVerificationBudget(user: CurrentUser, matchId: string): Promise<void> {
  try {
    enforceRateLimit("verification", `${user.id}:${matchId}`, VERIFICATION_LIMIT_MESSAGE);
    enforceRateLimit("verificationMatch", matchId, VERIFICATION_LIMIT_MESSAGE);
  } catch (err) {
    if (err instanceof HttpError && err.status === HTTP_TOO_MANY_REQUESTS) {
      await recordAgentLog({
        actorId: user.id,
        agentName: AGENT_NAMES.SAFETY,
        action: "VERIFICATION_RATE_LIMITED",
        entityType: "PotentialMatch",
        entityId: matchId,
        summary: `Trust & Safety Agent blocked repeated verification attempts by ${user.name}.`,
      });
    }
    throw err;
  }
}

/** Every answer must target one of this match's questions, at most once. */
function assertAnswersMatchQuestions(
  answers: Array<{ questionId: string }>,
  questionIds: ReadonlySet<string>
): void {
  const answered = new Set(answers.map((a) => a.questionId));
  if (answered.size !== answers.length) {
    throw badRequest("Answer each verification question only once.");
  }
  if (answers.some((a) => !questionIds.has(a.questionId))) {
    throw badRequest("Each answer must belong to one of this match's verification questions.");
  }
}

/** Opens recovery and safe messaging, and tells the finder, after a verified attempt. */
async function onVerified(match: SubmitMatch, score: number): Promise<RecoveryCase | null> {
  const recoveryCase = await ensureRecoveryCaseForMatch(match.id);
  await ensureMatchConversation(
    match,
    `Verification Agent confirmed ownership (${score}%). Safe messaging is now open to coordinate handover at a Campus Safe Hub.`
  );
  await dispatchNotification({
    userId: match.foundReport.userId,
    type: NOTIFICATION_TYPE.VERIFICATION_RESULT,
    title: "Owner verified for your found item",
    message: `Verification Agent confirmed ownership for "${match.foundReport.title}". Coordinate safe handover now.`,
    linkUrl: recoveryCase ? `/recovery/${recoveryCase.id}` : "/recovery",
  });
  return recoveryCase;
}

async function runOutcomeSideEffects(
  user: CurrentUser,
  match: SubmitMatch,
  attempt: VerificationAttempt
): Promise<RecoveryCase | null> {
  if (attempt.outcome === VERIFICATION_OUTCOME.VERIFIED) {
    return onVerified(match, attempt.score);
  }
  if (attempt.outcome === VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW) {
    await notifyStaff({
      title: "Ownership verification needs manual review",
      message: `Claimant ${user.name} scored ${attempt.score}% on "${match.foundReport.title}".`,
      linkUrl: "/admin",
      dedupeKey: (staffId) => `admin-review-${attempt.id}-${staffId}`,
    });
  }
  return null;
}

/**
 * Scores the owner's answers with the Verification Agent, records the attempt
 * and advances the match (never downgrading a decided match).
 */
export const POST = withApiHandler<VerifyRouteContext>(
  async (req: Request, ctx: VerifyRouteContext): Promise<Response> => {
    const user = await requireUser();
    const matchId = idSchema.parse((await ctx.params).matchId);
    const { answers } = await parseJsonBody(req, verificationSubmitSchema);

    const match = await prisma.potentialMatch.findUnique({
      where: { id: matchId },
      include: SUBMIT_INCLUDE,
    });
    if (!match) throw notFound("Match not found.");
    assertCanSubmit(user, match);
    await enforceVerificationBudget(user, match.id);

    if (match.verificationQuestions.length === 0) {
      await ensureQuestionsForMatch(match.id, match.foundReport);
      throw conflict("Verification questions were just prepared. Reload the page and answer them.");
    }
    const questions = match.verificationQuestions.map((q) => ({
      id: q.id,
      expectedKeywords: safeJsonParse<string[]>(q.expectedKeywords, []),
    }));
    assertAnswersMatchQuestions(answers, new Set(questions.map((q) => q.id)));

    const evaluation = evaluateVerificationAnswers(questions, answers);
    const nextStatus = getMatchStatusAfterVerification(match.status, evaluation.outcome);

    // Record the attempt and move the match atomically; a concurrent decision
    // (e.g. staff approval) makes the compare-and-set fail and rolls back.
    const attempt = await prisma.$transaction(async (tx) => {
      const created = await tx.verificationAttempt.create({
        data: {
          matchId: match.id,
          claimantId: user.id,
          answersJson: JSON.stringify(answers),
          score: evaluation.score,
          outcome: evaluation.outcome,
          aiEvaluation: evaluation.aiEvaluation,
        },
      });
      await transitionMatchStatus(match.id, VERIFIABLE_MATCH_STATUSES, nextStatus, tx);
      return created;
    });

    const recoveryCase = await runOutcomeSideEffects(user, match, attempt);
    await Promise.all([
      dispatchNotification({
        userId: user.id,
        type: NOTIFICATION_TYPE.VERIFICATION_RESULT,
        title: CLAIMANT_TITLES[evaluation.outcome],
        message: evaluation.aiEvaluation,
        linkUrl: recoveryCase ? `/recovery/${recoveryCase.id}` : `/verify/${match.id}`,
      }),
      recordAgentLog({
        actorId: user.id,
        agentName: AGENT_NAMES.VERIFICATION,
        action: `VERIFICATION_${evaluation.outcome}`,
        entityType: "VerificationAttempt",
        entityId: attempt.id,
        summary: `Verification Agent scored attempt ${evaluation.score}% (${evaluation.outcome}) for match ${match.id}.`,
      }),
    ]);

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        score: attempt.score,
        outcome: attempt.outcome,
        aiEvaluation: attempt.aiEvaluation,
        createdAt: attempt.createdAt,
      },
      recoveryCase,
      matchStatus: nextStatus,
    });
  }
);
