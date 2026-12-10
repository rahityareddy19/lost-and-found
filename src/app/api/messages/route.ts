import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { messageSchema } from "@/lib/validation";
import { runTrustSafetyCheck } from "@/lib/agents/intelligence";
import { dispatchNotification, recordAgentLog } from "@/lib/agents/workflow";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const activeConvId = url.searchParams.get("c");

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [{ participantOneId: user.id }, { participantTwoId: user.id }],
      },
      include: {
        participantOne: { select: { id: true, name: true, role: true } },
        participantTwo: { select: { id: true, name: true, role: true } },
        match: {
          select: {
            id: true,
            status: true,
            overallScore: true,
            lostReport: { select: { id: true, title: true, shareContactConsent: true } },
            foundReport: { select: { id: true, title: true } },
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const sanitized = conversations.map((c) => {
      const other =
        c.participantOneId === user.id ? c.participantTwo : c.participantOne;
      const lastMessage = c.messages[c.messages.length - 1] ?? null;
      return {
        id: c.id,
        subject: c.subject,
        isBlocked: c.isBlocked,
        blockedById: c.blockedById,
        blockReason: c.blockReason,
        matchId: c.matchId,
        matchStatus: c.match?.status ?? null,
        otherParticipant: {
          id: other.id,
          name: other.name,
          role: other.role,
          // Privacy rule: email and phone NEVER exposed in messaging
        },
        lastMessage,
        messages: c.messages,
        updatedAt: c.updatedAt,
      };
    });

    return NextResponse.json({
      conversations: sanitized,
      activeConversationId: activeConvId || sanitized[0]?.id || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`msg:${user.id}`, 30, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Messaging rate limit exceeded. Please wait briefly." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      conversationId?: string;
      matchId?: string;
      body?: string;
    };

    const parsed = messageSchema.safeParse({ body: body.body });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const safety = runTrustSafetyCheck(parsed.data.body);
    if (!safety.safe) {
      await recordAgentLog({
        actorId: user.id,
        agentName: "SAFETY_AGENT",
        action: "UNSAFE_MESSAGE_BLOCKED",
        entityType: "Conversation",
        entityId: body.conversationId || "new",
        summary: `Trust & Safety Agent blocked unsafe message (${safety.flaggedReasons.join(", ")}).`,
      });
      return NextResponse.json(
        { error: safety.sanitizedWarning || "Message blocked by Trust & Safety." },
        { status: 400 }
      );
    }

    let conv = body.conversationId
      ? await prisma.conversation.findUnique({
          where: { id: body.conversationId },
        })
      : null;

    if (!conv && body.matchId) {
      const match = await prisma.potentialMatch.findUnique({
        where: { id: body.matchId },
        include: { lostReport: true, foundReport: true },
      });
      if (!match) {
        return NextResponse.json({ error: "Match not found" }, { status: 404 });
      }
      conv = await prisma.conversation.findFirst({
        where: { matchId: match.id },
      });
      if (!conv) {
        conv = await prisma.conversation.create({
          data: {
            matchId: match.id,
            participantOneId: match.lostReport.userId,
            participantTwoId: match.foundReport.userId,
            subject: `Recovery: ${match.lostReport.title}`,
          },
        });
      }
    }

    if (!conv) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    if (
      conv.participantOneId !== user.id &&
      conv.participantTwoId !== user.id
    ) {
      return NextResponse.json(
        { error: "You are not part of this conversation." },
        { status: 403 }
      );
    }

    if (conv.isBlocked) {
      return NextResponse.json(
        { error: "This conversation has been blocked for safety." },
        { status: 403 }
      );
    }

    const msg = await prisma.message.create({
      data: {
        conversationId: conv.id,
        senderId: user.id,
        body: parsed.data.body,
        isFlagged: safety.flaggedReasons.length > 0,
      },
    });

    await prisma.conversation.update({
      where: { id: conv.id },
      data: { updatedAt: new Date() },
    });

    // If PII was detected, add a gentle system reminder without blocking
    if (safety.sanitizedWarning) {
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          body: safety.sanitizedWarning,
          isSystem: true,
        },
      });
    }

    const recipientId =
      conv.participantOneId === user.id
        ? conv.participantTwoId
        : conv.participantOneId;

    await dispatchNotification({
      userId: recipientId,
      type: "MESSAGE",
      title: `New message from ${user.name}`,
      message: parsed.data.body.slice(0, 90),
      linkUrl: `/messages?c=${conv.id}`,
    });

    return NextResponse.json({ message: msg, warning: safety.sanitizedWarning }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
