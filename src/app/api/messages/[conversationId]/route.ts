import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { dispatchNotification, recordAgentLog } from "@/lib/agents/workflow";
import { handleApiError } from "@/lib/api-helpers";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const user = await requireUser();
    const { conversationId } = await context.params;
    const { action, reason } = (await req.json()) as {
      action: "BLOCK" | "REPORT";
      reason?: string;
    };

    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conv) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    if (
      conv.participantOneId !== user.id &&
      conv.participantTwoId !== user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (action === "BLOCK") {
      const updated = await prisma.conversation.update({
        where: { id: conversationId },
        data: {
          isBlocked: true,
          blockedById: user.id,
          blockReason: reason || "User blocked conversation",
        },
      });
      await prisma.message.create({
        data: {
          conversationId,
          body: "Conversation blocked by participant. Campus Safety staff have been notified if needed.",
          isSystem: true,
        },
      });
      await recordAgentLog({
        actorId: user.id,
        agentName: "SAFETY_AGENT",
        action: "CONVERSATION_BLOCKED",
        entityType: "Conversation",
        entityId: conversationId,
        summary: `User ${user.name} blocked conversation (${reason || "No reason specified"}).`,
      });
      return NextResponse.json({ conversation: updated });
    }

    // REPORT action escalates to admin
    const admins = await prisma.user.findMany({
      where: { role: { in: ["ADMIN", "STAFF"] } },
      select: { id: true },
    });
    for (const adm of admins) {
      await dispatchNotification({
        userId: adm.id,
        type: "ADMIN_REVIEW",
        title: "Conversation reported for safety review",
        message: `${user.name} reported conversation "${conv.subject}": ${reason || "Safety concern"}`,
        linkUrl: `/admin`,
      });
    }

    await recordAgentLog({
      actorId: user.id,
      agentName: "SAFETY_AGENT",
      action: "CONVERSATION_REPORTED",
      entityType: "Conversation",
      entityId: conversationId,
      summary: `Trust & Safety Agent escalated reported conversation to campus staff.`,
    });

    return NextResponse.json({ reported: true });
  } catch (err) {
    return handleApiError(err);
  }
}
