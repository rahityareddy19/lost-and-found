import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { conflict, forbidden, notFound } from "@/lib/errors";
import { idSchema, matchActionSchema } from "@/lib/validation";
import {
  AGENT_NAMES,
  MATCH_ACTION,
  NOTIFICATION_TYPE,
  type MatchAction,
  type MatchStatus,
} from "@/lib/constants";
import { canViewMatch } from "@/lib/policy";
import {
  canActorPerformMatchAction,
  getLifecycleActor,
  getNextMatchStatus,
  isTerminalMatchStatus,
} from "@/lib/state-machines";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  ensureRecoveryCaseForMatch,
  recordAgentLog,
} from "@/lib/agents/workflow";
import { transitionMatchStatus } from "@/lib/match-service";

interface MatchRouteContext {
  params: Promise<{ id: string }>;
}

const MATCH_ACTION_INCLUDE = {
  lostReport: true,
  foundReport: true,
} satisfies Prisma.PotentialMatchInclude;

type MatchWithReports = Prisma.PotentialMatchGetPayload<{ include: typeof MATCH_ACTION_INCLUDE }>;

interface ActionContext {
  user: CurrentUser;
  match: MatchWithReports;
  nextStatus: MatchStatus;
}

const ACTION_DENIED_MESSAGES: Record<MatchAction, string> = {
  [MATCH_ACTION.CONFIRM]: "Only the person who reported this item lost can confirm the match.",
  [MATCH_ACTION.START_VERIFICATION]:
    "Only the person who reported this item lost can start ownership verification.",
  [MATCH_ACTION.REJECT]: "Only the owner or the finder can reject this match.",
  [MATCH_ACTION.START_RECOVERY]: "Only the owner or the finder can open recovery for this match.",
};

const ACTION_BLOCKED_MESSAGES: Record<MatchAction, string> = {
  [MATCH_ACTION.CONFIRM]: "Only new (pending) matches can be confirmed.",
  [MATCH_ACTION.START_VERIFICATION]: "Verification can only start on a pending or confirmed match.",
  [MATCH_ACTION.REJECT]: "This match can no longer be rejected.",
  [MATCH_ACTION.START_RECOVERY]:
    "Ownership verification must be completed before starting recovery.",
};

function describeBlockedAction(status: string, action: MatchAction): string {
  if (isTerminalMatchStatus(status)) {
    return `This match is already ${status.toLowerCase()} and can no longer be changed.`;
  }
  return ACTION_BLOCKED_MESSAGES[action];
}

/** Participants other than the caller, with the link each should follow. */
function counterparties(
  user: CurrentUser,
  match: MatchWithReports
): Array<{ userId: string; isOwner: boolean }> {
  return [
    { userId: match.lostReport.userId, isOwner: true },
    { userId: match.foundReport.userId, isOwner: false },
  ].filter((party) => party.userId !== user.id);
}

async function confirmMatch({ user, match, nextStatus }: ActionContext): Promise<Response> {
  await ensureQuestionsForMatch(match.id, match.foundReport);
  await Promise.all([
    ...counterparties(user, match).map((party) =>
      dispatchNotification({
        userId: party.userId,
        type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
        title: "Match confirmed",
        message: party.isOwner
          ? `Your match for "${match.lostReport.title}" was confirmed. Complete verification to unlock recovery.`
          : `The owner confirmed a possible match for your found "${match.foundReport.title}". Ownership verification comes next.`,
        linkUrl: party.isOwner ? `/verify/${match.id}` : "/matches",
      })
    ),
    recordAgentLog({
      actorId: user.id,
      agentName: AGENT_NAMES.USER,
      action: "MATCH_CONFIRMED",
      entityType: "PotentialMatch",
      entityId: match.id,
      summary: `${user.name} confirmed potential match between ${match.lostReport.reportCode} and ${match.foundReport.reportCode}.`,
    }),
  ]);
  return NextResponse.json({ match: { id: match.id, status: nextStatus } });
}

async function rejectMatch({ user, match, nextStatus }: ActionContext): Promise<Response> {
  await Promise.all([
    ...counterparties(user, match).map((party) =>
      dispatchNotification({
        userId: party.userId,
        type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
        title: "Potential match declined",
        message: `A suggested match for "${party.isOwner ? match.lostReport.title : match.foundReport.title}" was marked as not a fit.`,
        linkUrl: "/matches",
      })
    ),
    recordAgentLog({
      actorId: user.id,
      agentName: AGENT_NAMES.USER,
      action: "MATCH_REJECTED",
      entityType: "PotentialMatch",
      entityId: match.id,
      summary: `${user.name} rejected match ${match.id} as not a fit.`,
    }),
  ]);
  return NextResponse.json({ match: { id: match.id, status: nextStatus } });
}

async function startVerification({ user, match, nextStatus }: ActionContext): Promise<Response> {
  await ensureQuestionsForMatch(match.id, match.foundReport);
  await recordAgentLog({
    actorId: user.id,
    agentName: AGENT_NAMES.VERIFICATION,
    action: "VERIFICATION_STARTED",
    entityType: "PotentialMatch",
    entityId: match.id,
    summary: `${user.name} started ownership verification for match ${match.id}.`,
  });
  return NextResponse.json({
    match: { id: match.id, status: nextStatus },
    redirectTo: `/verify/${match.id}`,
  });
}

async function startRecovery({ match }: ActionContext): Promise<Response> {
  const recovery = await ensureRecoveryCaseForMatch(match.id);
  if (!recovery) throw notFound("Match not found.");
  return NextResponse.json({ recovery, redirectTo: `/recovery/${recovery.id}` });
}

const ACTION_HANDLERS: Record<MatchAction, (ctx: ActionContext) => Promise<Response>> = {
  [MATCH_ACTION.CONFIRM]: confirmMatch,
  [MATCH_ACTION.REJECT]: rejectMatch,
  [MATCH_ACTION.START_VERIFICATION]: startVerification,
  [MATCH_ACTION.START_RECOVERY]: startRecovery,
};

/**
 * Applies a match action (CONFIRM, REJECT, START_VERIFICATION, START_RECOVERY).
 * Role rules and legal transitions come from `src/lib/state-machines.ts`; the
 * status change is a compare-and-set so concurrent updates cannot collide.
 */
export const PATCH = withApiHandler<MatchRouteContext>(
  async (req: Request, ctx: MatchRouteContext): Promise<Response> => {
    const user = await requireUser();
    const id = idSchema.parse((await ctx.params).id);
    const { action } = await parseJsonBody(req, matchActionSchema);
    enforceRateLimit("matchAction", user.id);

    const match = await prisma.potentialMatch.findUnique({
      where: { id },
      include: MATCH_ACTION_INCLUDE,
    });
    if (!match) throw notFound("Match not found.");
    if (!canViewMatch(user, match)) {
      throw forbidden("You are not authorized to update this match.");
    }
    if (!canActorPerformMatchAction(getLifecycleActor(user, match), action)) {
      throw forbidden(ACTION_DENIED_MESSAGES[action]);
    }

    const nextStatus = getNextMatchStatus(match.status, action);
    if (!nextStatus) throw conflict(describeBlockedAction(match.status, action));
    if (nextStatus !== match.status) {
      await transitionMatchStatus(match.id, [match.status], nextStatus);
    }

    return ACTION_HANDLERS[action]({ user, match, nextStatus });
  }
);
