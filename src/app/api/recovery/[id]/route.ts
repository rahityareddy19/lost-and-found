import { NextResponse } from "next/server";
import type { Prisma, RecoveryCase } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { conflict, forbidden, notFound } from "@/lib/errors";
import { idSchema, recoveryUpdateSchema } from "@/lib/validation";
import { dispatchNotification, recordAgentLog } from "@/lib/agents/workflow";
import {
  AGENT_NAMES,
  MATCH_STATUS,
  NOTIFICATION_TYPE,
  RECOVERY_STAGE,
  REPORT_STATUS,
  type RecoveryStage,
} from "@/lib/constants";
import { isStaff } from "@/lib/policy";
import {
  completesRecovery,
  isRecoveryStage,
  planRecoveryUpdate,
  type LifecycleActor,
  type RecoveryNextState,
  type RecoveryUpdateRequest,
} from "@/lib/state-machines";

interface RecoveryRouteContext {
  params: Promise<{ id: string }>;
}

type RecoveryUpdate = z.infer<typeof recoveryUpdateSchema>;

const CASE_INCLUDE = {
  match: { select: { id: true, status: true, lostReportId: true, foundReportId: true } },
} satisfies Prisma.RecoveryCaseInclude;

type CaseWithMatch = Prisma.RecoveryCaseGetPayload<{ include: typeof CASE_INCLUDE }>;

interface MergedCase extends RecoveryNextState {
  handoverLocation: string | null;
  handoverTime: string | null;
}

function getRecoveryActor(user: CurrentUser, existing: CaseWithMatch): LifecycleActor {
  return {
    isOwner: existing.ownerId === user.id,
    isFinder: existing.finderId === user.id,
    isStaff: isStaff(user),
  };
}

/** What the request asks for; unchanged handover values do not count as a change. */
function describeRequest(data: RecoveryUpdate, existing: CaseWithMatch): RecoveryUpdateRequest {
  const changesLocation =
    data.handoverLocation !== undefined && data.handoverLocation !== existing.handoverLocation;
  const changesTime =
    data.handoverTime !== undefined && data.handoverTime !== existing.handoverTime;
  return {
    requestedStage: data.stage,
    changesHandover: changesLocation || changesTime,
    confirmsHandover: data.confirmHandover === true,
    setsRating: data.rating !== undefined || data.feedback !== undefined,
  };
}

/** Case state after this request; confirmations are recorded per party, never trusted from the body. */
function mergeCase(
  data: RecoveryUpdate,
  existing: CaseWithMatch,
  actor: LifecycleActor
): MergedCase {
  const confirms = data.confirmHandover === true;
  const handoverLocation = data.handoverLocation ?? existing.handoverLocation;
  const handoverTime = data.handoverTime ?? existing.handoverTime;
  return {
    handoverLocation,
    handoverTime,
    handoverScheduled: Boolean(handoverLocation && handoverTime),
    ownerConfirmed: existing.ownerConfirmed || (confirms && actor.isOwner),
    finderConfirmed: existing.finderConfirmed || (confirms && actor.isFinder),
  };
}

/** Marks the match recovered and both reports resolved once the item is back. */
async function markMatchRecovered(
  tx: Prisma.TransactionClient,
  match: CaseWithMatch["match"]
): Promise<void> {
  await tx.potentialMatch.update({
    where: { id: match.id },
    data: { status: MATCH_STATUS.RECOVERED },
  });
  await tx.lostReport.update({
    where: { id: match.lostReportId },
    data: { status: REPORT_STATUS.RESOLVED },
  });
  await tx.foundReport.update({
    where: { id: match.foundReportId },
    data: { status: REPORT_STATUS.RESOLVED },
  });
}

/**
 * Persists the update with optimistic locking on `updatedAt`, so two parties
 * confirming at the same moment cannot overwrite each other's confirmation.
 */
async function saveCase(
  existing: CaseWithMatch,
  data: RecoveryUpdate,
  merged: MergedCase,
  stage: RecoveryStage,
  completes: boolean
): Promise<RecoveryCase> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.recoveryCase.updateMany({
      where: { id: existing.id, updatedAt: existing.updatedAt },
      data: {
        stage,
        handoverLocation: merged.handoverLocation,
        handoverTime: merged.handoverTime,
        ownerConfirmed: merged.ownerConfirmed,
        finderConfirmed: merged.finderConfirmed,
        proofImageUrl: data.proofImageUrl ?? existing.proofImageUrl,
        rating: data.rating ?? existing.rating,
        feedback: data.feedback ?? existing.feedback,
        notes: data.notes ?? existing.notes,
      },
    });
    if (count === 0) {
      throw conflict("This recovery case was updated by someone else. Refresh and try again.");
    }
    if (completes) await markMatchRecovered(tx, existing.match);
    return tx.recoveryCase.findUniqueOrThrow({ where: { id: existing.id } });
  });
}

/** Tells every other party (both of them when staff act) about the change. */
async function announceUpdate(
  user: CurrentUser,
  existing: CaseWithMatch,
  from: RecoveryStage,
  to: RecoveryStage,
  staffOverride: boolean
): Promise<void> {
  const recipients = [existing.ownerId, existing.finderId].filter((id) => id !== user.id);
  await Promise.all([
    ...recipients.map((userId) =>
      dispatchNotification({
        userId,
        type: NOTIFICATION_TYPE.RECOVERY_UPDATE,
        title: `Recovery update (${existing.caseCode})`,
        message: `Case is at stage "${to.replace(/_/g, " ").toLowerCase()}".`,
        linkUrl: "/recovery",
      })
    ),
    recordAgentLog({
      actorId: user.id,
      agentName: AGENT_NAMES.RECOVERY,
      action: "RECOVERY_UPDATED",
      entityType: "RecoveryCase",
      entityId: existing.id,
      summary: `Recovery Coordinator Agent updated ${existing.caseCode} from ${from} to ${to}.`,
      metadata: { from, to, staffOverride },
    }),
  ]);
}

/**
 * Updates a recovery case. Participants move forward only as far as the
 * server-derived facts allow (dual handover confirmation gates ITEM_RETURNED
 * and CASE_CLOSED); only the owner may rate; staff may manage any case.
 */
export const PATCH = withApiHandler<RecoveryRouteContext>(
  async (req: Request, ctx: RecoveryRouteContext): Promise<Response> => {
    const user = await requireUser();
    const id = idSchema.parse((await ctx.params).id);
    const data = await parseJsonBody(req, recoveryUpdateSchema);
    enforceRateLimit("recoveryUpdate", user.id);

    const existing = await prisma.recoveryCase.findUnique({ where: { id }, include: CASE_INCLUDE });
    if (!existing) throw notFound("Recovery case not found.");
    const actor = getRecoveryActor(user, existing);
    if (!actor.isOwner && !actor.isFinder && !actor.isStaff) {
      throw forbidden("You do not have access to this recovery case.");
    }

    const currentStage = isRecoveryStage(existing.stage)
      ? existing.stage
      : RECOVERY_STAGE.MATCH_IDENTIFIED;
    const merged = mergeCase(data, existing, actor);
    const decision = planRecoveryUpdate({
      currentStage,
      matchStatus: existing.match.status,
      actor,
      request: describeRequest(data, existing),
      next: merged,
    });
    if (!decision.allowed) {
      throw decision.kind === "forbidden" ? forbidden(decision.reason) : conflict(decision.reason);
    }

    const completes = completesRecovery(currentStage, decision.stage);
    const recoveryCase = await saveCase(existing, data, merged, decision.stage, completes);
    await announceUpdate(user, existing, currentStage, decision.stage, decision.staffOverride);

    return NextResponse.json({ recoveryCase });
  }
);
