import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { verificationSubmitSchema } from "@/lib/validation";
import { evaluateVerificationAnswers } from "@/lib/agents/intelligence";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  ensureRecoveryCaseForMatch,
  recordAgentLog,
  serializeReportPublic,
} from "@/lib/agents/workflow";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const user = await requireUser();
    const { matchId } = await context.params;

    const match = await prisma.potentialMatch.findUnique({
      where: { id: matchId },
      include: {
        lostReport: { include: { campusLocation: true, images: true } },
        foundReport: { include: { campusLocation: true, images: true } },
        verificationQuestions: { orderBy: { orderIndex: "asc" } },
        verificationAttempts: {
          where:
            user.role === "ADMIN" || user.role === "STAFF"
              ? {}
              : { claimantId: user.id },
          orderBy: { createdAt: "desc" },
        },
        recoveryCase: { select: { id: true, caseCode: true, stage: true } },
      },
    });

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    if (match.verificationQuestions.length === 0) {
      await ensureQuestionsForMatch(match.id, match.foundReport);
    }

    const questions = await prisma.verificationQuestion.findMany({
      where: { matchId },
      orderBy: { orderIndex: "asc" },
      // IMPORTANT: NEVER return expectedKeywords to the client!
      select: {
        id: true,
        questionText: true,
        hint: true,
        orderIndex: true,
      },
    });

    return NextResponse.json({
      match: {
        id: match.id,
        overallScore: match.overallScore,
        confidenceLabel: match.confidenceLabel,
        status: match.status,
        reasons: safeJsonParse<string[]>(match.reasons, []),
        lostReport: serializeReportPublic(match.lostReport, "LOST", {
          date: match.lostReport.dateLost,
        }),
        foundReport: serializeReportPublic(match.foundReport, "FOUND", {
          date: match.foundReport.dateFound,
          custodyLocation: match.foundReport.custodyLocation,
        }),
        recoveryCase: match.recoveryCase,
      },
      questions,
      attempts: match.verificationAttempts.map((a) => ({
        id: a.id,
        score: a.score,
        outcome: a.outcome,
        aiEvaluation: a.aiEvaluation,
        reviewNotes: a.reviewNotes,
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const user = await requireUser();
    const { matchId } = await context.params;

    // Rate limit verification attempts to prevent brute-force guessing
    const rl = checkRateLimit(`verify:${matchId}:${user.id}`, 4, 15 * 60 * 1000);
    if (!rl.allowed) {
      await recordAgentLog({
        actorId: user.id,
        agentName: "SAFETY_AGENT",
        action: "VERIFICATION_RATE_LIMITED",
        entityType: "PotentialMatch",
        entityId: matchId,
        summary: `Trust & Safety Agent blocked repeated verification attempts by ${user.name}.`,
      });
      return NextResponse.json(
        {
          error: `Maximum verification attempts reached for security. Try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minutes or request staff review.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = verificationSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification submission" },
        { status: 400 }
      );
    }

    const match = await prisma.potentialMatch.findUnique({
      where: { id: matchId },
      include: {
        lostReport: true,
        foundReport: true,
        verificationQuestions: { orderBy: { orderIndex: "asc" } },
      },
    });
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    if (match.foundReport.userId === user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "The finder cannot verify ownership of their own found report." },
        { status: 403 }
      );
    }

    const questionsWithKeywords = match.verificationQuestions.map((q) => ({
      id: q.id,
      expectedKeywords: safeJsonParse<string[]>(q.expectedKeywords, []),
    }));

    const evaluation = evaluateVerificationAnswers(
      questionsWithKeywords,
      parsed.data.answers
    );

    const attempt = await prisma.verificationAttempt.create({
      data: {
        matchId,
        claimantId: user.id,
        answersJson: JSON.stringify(parsed.data.answers),
        score: evaluation.score,
        outcome: evaluation.outcome,
        aiEvaluation: evaluation.aiEvaluation,
      },
    });

    const newMatchStatus =
      evaluation.outcome === "VERIFIED"
        ? "VERIFIED"
        : evaluation.outcome === "NEEDS_MANUAL_REVIEW"
        ? "MANUAL_REVIEW"
        : "VERIFYING";

    await prisma.potentialMatch.update({
      where: { id: matchId },
      data: { status: newMatchStatus },
    });

    let recoveryCase = null;
    if (evaluation.outcome === "VERIFIED") {
      recoveryCase = await ensureRecoveryCaseForMatch(matchId);
      // Create privacy-safe conversation if not already created
      const existingConv = await prisma.conversation.findFirst({
        where: { matchId },
      });
      if (!existingConv) {
        await prisma.conversation.create({
          data: {
            matchId,
            participantOneId: match.lostReport.userId,
            participantTwoId: match.foundReport.userId,
            subject: `Recovery: ${match.lostReport.title}`,
            messages: {
              create: {
                body: `Verification Agent confirmed ownership (${evaluation.score}%). Safe messaging is now open to coordinate handover at a Campus Safe Hub.`,
                isSystem: true,
              },
            },
          },
        });
      }
      await dispatchNotification({
        userId: match.foundReport.userId,
        type: "VERIFICATION_RESULT",
        title: "Owner verified for your found item",
        message: `Verification Agent confirmed ownership for "${match.foundReport.title}". Coordinate safe handover now.`,
        linkUrl: `/recovery/${recoveryCase?.id}`,
      });
    } else if (evaluation.outcome === "NEEDS_MANUAL_REVIEW") {
      const admins = await prisma.user.findMany({
        where: { role: { in: ["ADMIN", "STAFF"] } },
        select: { id: true },
      });
      for (const adm of admins) {
        await dispatchNotification({
          userId: adm.id,
          type: "ADMIN_REVIEW",
          title: "Ownership verification needs manual review",
          message: `Claimant ${user.name} scored ${evaluation.score}% on "${match.foundReport.title}".`,
          linkUrl: `/admin`,
          dedupeKey: `admin-review-${attempt.id}-${adm.id}`,
        });
      }
    }

    await dispatchNotification({
      userId: user.id,
      type: "VERIFICATION_RESULT",
      title:
        evaluation.outcome === "VERIFIED"
          ? "Ownership verified!"
          : evaluation.outcome === "NEEDS_MANUAL_REVIEW"
          ? "Verification sent for staff review"
          : "Verification not confirmed",
      message: evaluation.aiEvaluation,
      linkUrl: recoveryCase ? `/recovery/${recoveryCase.id}` : `/verify/${matchId}`,
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "VERIFICATION_AGENT",
      action: `VERIFICATION_${evaluation.outcome}`,
      entityType: "VerificationAttempt",
      entityId: attempt.id,
      summary: `Verification Agent scored attempt ${evaluation.score}% (${evaluation.outcome}) for match ${matchId}.`,
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        score: attempt.score,
        outcome: attempt.outcome,
        aiEvaluation: attempt.aiEvaluation,
        createdAt: attempt.createdAt,
      },
      recoveryCase,
      remainingAttempts: rl.remaining,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
