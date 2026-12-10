import { NextResponse } from "next/server";
import type { Conversation } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { forbidden, notFound } from "@/lib/errors";
import { conversationActionSchema, idSchema } from "@/lib/validation";
import { recordAgentLog } from "@/lib/agents/workflow";
import { AGENT_NAMES, CONVERSATION_ACTION } from "@/lib/constants";
import { notifyStaff } from "@/lib/match-service";

interface ConversationRouteContext {
  params: Promise<{ conversationId: string }>;
}

const DEFAULT_BLOCK_REASON = "User blocked conversation";
const DEFAULT_REPORT_REASON = "Safety concern";
const BLOCK_SYSTEM_MESSAGE =
  "Conversation blocked by participant. Campus Safety staff have been notified if needed.";

/** Blocks the conversation for both parties; repeated blocks are a no-op. */
async function blockConversation(
  user: CurrentUser,
  conv: Conversation,
  reason: string | undefined
): Promise<Response> {
  if (conv.isBlocked) return NextResponse.json({ conversation: conv });

  const blockReason = reason || DEFAULT_BLOCK_REASON;
  const conversation = await prisma.$transaction(async (tx) => {
    const updated = await tx.conversation.update({
      where: { id: conv.id },
      data: { isBlocked: true, blockedById: user.id, blockReason },
    });
    await tx.message.create({
      data: { conversationId: conv.id, body: BLOCK_SYSTEM_MESSAGE, isSystem: true },
    });
    return updated;
  });
  await recordAgentLog({
    actorId: user.id,
    agentName: AGENT_NAMES.SAFETY,
    action: "CONVERSATION_BLOCKED",
    entityType: "Conversation",
    entityId: conv.id,
    summary: `User ${user.name} blocked conversation (${blockReason}).`,
  });
  return NextResponse.json({ conversation });
}

/** Escalates the conversation to campus staff; one alert per reporter per conversation. */
async function reportConversation(
  user: CurrentUser,
  conv: Conversation,
  reason: string | undefined
): Promise<Response> {
  await notifyStaff({
    title: "Conversation reported for safety review",
    message: `${user.name} reported conversation "${conv.subject}": ${reason || DEFAULT_REPORT_REASON}`,
    linkUrl: "/admin",
    dedupeKey: (staffId) => `conversation-report-${conv.id}-${user.id}-${staffId}`,
  });
  await recordAgentLog({
    actorId: user.id,
    agentName: AGENT_NAMES.SAFETY,
    action: "CONVERSATION_REPORTED",
    entityType: "Conversation",
    entityId: conv.id,
    summary: "Trust & Safety Agent escalated reported conversation to campus staff.",
  });
  return NextResponse.json({ reported: true });
}

/** Trust & Safety actions (BLOCK or REPORT) for a conversation participant. */
export const PATCH = withApiHandler<ConversationRouteContext>(
  async (req: Request, ctx: ConversationRouteContext): Promise<Response> => {
    const user = await requireUser();
    enforceRateLimit("conversationSafety", user.id);
    const conversationId = idSchema.parse((await ctx.params).conversationId);
    const { action, reason } = await parseJsonBody(req, conversationActionSchema);

    const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw notFound("Conversation not found.");
    if (conv.participantOneId !== user.id && conv.participantTwoId !== user.id) {
      throw forbidden("You are not part of this conversation.");
    }

    return action === CONVERSATION_ACTION.BLOCK
      ? blockConversation(user, conv, reason)
      : reportConversation(user, conv, reason);
  }
);
