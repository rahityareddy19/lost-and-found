import { NextResponse } from "next/server";
import type { Conversation, Message, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonBody,
  parseSearchParams,
  withApiHandler,
} from "@/lib/api-helpers";
import { badRequest, conflict, forbidden, notFound } from "@/lib/errors";
import { conversationListQuerySchema, sendMessageSchema } from "@/lib/validation";
import { runTrustSafetyCheck } from "@/lib/agents/intelligence";
import { dispatchNotification, recordAgentLog } from "@/lib/agents/workflow";
import { AGENT_NAMES, NOTIFICATION_TYPE } from "@/lib/constants";
import { isMatchParticipant, isStaff } from "@/lib/policy";
import { canOpenConversationForMatch } from "@/lib/state-machines";
import { ensureMatchConversation } from "@/lib/match-service";

/** Conversations listed per request, most recently active first. */
const CONVERSATION_LIST_LIMIT = 50;
/** Most recent messages loaded per conversation. */
const MESSAGES_PER_CONVERSATION = 100;
/** Characters of the message body echoed into the recipient's notification. */
const NOTIFICATION_PREVIEW_LENGTH = 90;

type SendMessageInput = z.infer<typeof sendMessageSchema>;

const CONVERSATION_LIST_INCLUDE = {
  // Privacy rule: email and phone are NEVER exposed in messaging.
  participantOne: { select: { id: true, name: true, role: true } },
  participantTwo: { select: { id: true, name: true, role: true } },
  match: { select: { id: true, status: true } },
  messages: {
    orderBy: { createdAt: "desc" },
    take: MESSAGES_PER_CONVERSATION,
    select: { id: true, senderId: true, body: true, isSystem: true, createdAt: true },
  },
} satisfies Prisma.ConversationInclude;

type ConversationRow = Prisma.ConversationGetPayload<{ include: typeof CONVERSATION_LIST_INCLUDE }>;

const MATCH_FOR_CHAT_SELECT = {
  id: true,
  status: true,
  lostReport: { select: { userId: true, title: true } },
  foundReport: { select: { userId: true } },
} satisfies Prisma.PotentialMatchSelect;

type MatchForChat = Prisma.PotentialMatchGetPayload<{ select: typeof MATCH_FOR_CHAT_SELECT }>;

/** Where a new message goes: an existing conversation, or a match whose chat is not open yet. */
type MessageTarget = { conversation: Conversation } | { match: MatchForChat };

function isConversationParticipant(user: CurrentUser, conv: Conversation): boolean {
  return conv.participantOneId === user.id || conv.participantTwoId === user.id;
}

function serializeConversation(c: ConversationRow, user: CurrentUser) {
  const other = c.participantOneId === user.id ? c.participantTwo : c.participantOne;
  const messages = [...c.messages].reverse();
  return {
    id: c.id,
    subject: c.subject,
    isBlocked: c.isBlocked,
    blockedById: c.blockedById,
    blockReason: c.blockReason,
    matchId: c.matchId,
    matchStatus: c.match?.status ?? null,
    otherParticipant: other,
    lastMessage: messages[messages.length - 1] ?? null,
    messages,
    updatedAt: c.updatedAt,
  };
}

/** Lists the caller's conversations with their most recent messages. */
export const GET = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  const { c: requestedId } = parseSearchParams(req, conversationListQuerySchema);

  const conversations = await prisma.conversation.findMany({
    where: { OR: [{ participantOneId: user.id }, { participantTwoId: user.id }] },
    include: CONVERSATION_LIST_INCLUDE,
    orderBy: { updatedAt: "desc" },
    take: CONVERSATION_LIST_LIMIT,
  });
  const sanitized = conversations.map((c) => serializeConversation(c, user));
  const activeConversationId =
    sanitized.find((c) => c.id === requestedId)?.id ?? sanitized[0]?.id ?? null;

  return NextResponse.json({ conversations: sanitized, activeConversationId });
});

async function resolveExistingConversation(
  user: CurrentUser,
  conversationId: string
): Promise<Conversation> {
  const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) throw notFound("Conversation not found.");
  if (!isConversationParticipant(user, conv)) {
    throw forbidden("You are not part of this conversation.");
  }
  return conv;
}

/**
 * Participation and match state are checked BEFORE anything is created, so
 * outsiders cannot spawn conversations on other people's matches.
 */
async function resolveMatchTarget(user: CurrentUser, matchId: string): Promise<MessageTarget> {
  const match = await prisma.potentialMatch.findUnique({
    where: { id: matchId },
    select: MATCH_FOR_CHAT_SELECT,
  });
  if (!match) throw notFound("Match not found.");
  if (!isMatchParticipant(user, match)) {
    throw forbidden("Only the owner and the finder can message about this match.");
  }
  const existing = await prisma.conversation.findFirst({ where: { matchId: match.id } });
  if (existing) return { conversation: existing };
  if (!isStaff(user) && !canOpenConversationForMatch(match.status)) {
    throw conflict("Confirm the match before opening a conversation.");
  }
  return { match };
}

async function resolveTarget(user: CurrentUser, input: SendMessageInput): Promise<MessageTarget> {
  if (input.conversationId) {
    return { conversation: await resolveExistingConversation(user, input.conversationId) };
  }
  if (input.matchId) return resolveMatchTarget(user, input.matchId);
  throw badRequest("Provide a conversationId or a matchId.");
}

function targetEntityId(target: MessageTarget): string {
  return "conversation" in target ? target.conversation.id : `match:${target.match.id}`;
}

/** Stores the message (and an optional safety reminder) and bumps the conversation. */
async function storeMessage(
  conversationId: string,
  senderId: string,
  body: string,
  flagged: boolean,
  warning: string | null
): Promise<Message> {
  return prisma.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: { conversationId, senderId, body, isFlagged: flagged },
    });
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    if (warning) {
      // PII was detected: add a gentle system reminder without blocking.
      await tx.message.create({ data: { conversationId, body: warning, isSystem: true } });
    }
    return message;
  });
}

/**
 * Sends a privacy-safe message. Rate limited, screened by the Trust & Safety
 * Agent, and restricted to conversation participants.
 */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  enforceRateLimit("message", user.id, "Messaging rate limit exceeded. Please wait briefly.");
  const input = await parseJsonBody(req, sendMessageSchema);

  const target = await resolveTarget(user, input);
  if ("conversation" in target && target.conversation.isBlocked) {
    throw forbidden("This conversation has been blocked for safety.");
  }

  const safety = runTrustSafetyCheck(input.body);
  if (!safety.safe) {
    await recordAgentLog({
      actorId: user.id,
      agentName: AGENT_NAMES.SAFETY,
      action: "UNSAFE_MESSAGE_BLOCKED",
      entityType: "Conversation",
      entityId: targetEntityId(target),
      summary: `Trust & Safety Agent blocked unsafe message (${safety.flaggedReasons.join(", ")}).`,
    });
    return NextResponse.json(
      { error: safety.sanitizedWarning ?? "Message blocked by Trust & Safety." },
      { status: 400 }
    );
  }

  const conv =
    "conversation" in target ? target.conversation : await ensureMatchConversation(target.match);
  const message = await storeMessage(
    conv.id,
    user.id,
    input.body,
    safety.flaggedReasons.length > 0,
    safety.sanitizedWarning
  );

  await dispatchNotification({
    userId: conv.participantOneId === user.id ? conv.participantTwoId : conv.participantOneId,
    type: NOTIFICATION_TYPE.MESSAGE,
    title: `New message from ${user.name}`,
    message: input.body.slice(0, NOTIFICATION_PREVIEW_LENGTH),
    linkUrl: `/messages?c=${conv.id}`,
  });

  return NextResponse.json(
    { message, conversationId: conv.id, warning: safety.sanitizedWarning },
    { status: 201 }
  );
});
