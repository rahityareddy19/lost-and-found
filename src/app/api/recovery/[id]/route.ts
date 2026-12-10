import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { recoveryUpdateSchema } from "@/lib/validation";
import { dispatchNotification, recordAgentLog } from "@/lib/agents/workflow";
import { handleApiError } from "@/lib/api-helpers";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();

    const parsed = recoveryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid recovery update" },
        { status: 400 }
      );
    }

    const existing = await prisma.recoveryCase.findUnique({
      where: { id },
      include: { match: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Recovery case not found" }, { status: 404 });
    }

    const isOwner = existing.ownerId === user.id;
    const isFinder = existing.finderId === user.id;
    const isStaff = user.role === "ADMIN" || user.role === "STAFF";
    if (!isOwner && !isFinder && !isStaff) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const data = parsed.data;
    const nextOwnerConfirmed =
      data.confirmHandover && isOwner ? true : existing.ownerConfirmed;
    const nextFinderConfirmed =
      data.confirmHandover && isFinder ? true : existing.finderConfirmed;

    let nextStage = data.stage || existing.stage;
    if (
      (data.handoverLocation || data.handoverTime) &&
      (nextStage === "OWNERSHIP_VERIFIED" ||
        nextStage === "MATCH_IDENTIFIED" ||
        nextStage === "VERIFICATION_PENDING")
    ) {
      nextStage = "HANDOVER_ARRANGED";
    }
    if (nextOwnerConfirmed && nextFinderConfirmed) {
      nextStage = data.rating ? "CASE_CLOSED" : "ITEM_RETURNED";
    }
    if (data.rating && (nextStage === "ITEM_RETURNED" || nextOwnerConfirmed)) {
      nextStage = "CASE_CLOSED";
    }

    const updated = await prisma.recoveryCase.update({
      where: { id },
      data: {
        stage: nextStage,
        handoverLocation: data.handoverLocation ?? existing.handoverLocation,
        handoverTime: data.handoverTime ?? existing.handoverTime,
        ownerConfirmed: nextOwnerConfirmed,
        finderConfirmed: nextFinderConfirmed,
        proofImageUrl: data.proofImageUrl ?? existing.proofImageUrl,
        rating: data.rating ?? existing.rating,
        feedback: data.feedback ?? existing.feedback,
        notes: data.notes ?? existing.notes,
      },
    });

    // Sync report statuses when item is returned or closed
    if (nextStage === "ITEM_RETURNED" || nextStage === "CASE_CLOSED") {
      await prisma.potentialMatch.update({
        where: { id: existing.matchId },
        data: { status: "RECOVERED" },
      });
      await prisma.lostReport.update({
        where: { id: existing.match.lostReportId },
        data: { status: "RESOLVED" },
      });
      await prisma.foundReport.update({
        where: { id: existing.match.foundReportId },
        data: { status: "RESOLVED" },
      });
    }

    const otherPartyId = isOwner ? existing.finderId : existing.ownerId;
    await dispatchNotification({
      userId: otherPartyId,
      type: "RECOVERY_UPDATE",
      title: `Recovery update (${existing.caseCode})`,
      message: `Case moved to stage "${nextStage.replace(/_/g, " ")}".`,
      linkUrl: `/recovery`,
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "RECOVERY_AGENT",
      action: "RECOVERY_UPDATED",
      entityType: "RecoveryCase",
      entityId: id,
      summary: `Recovery Coordinator Agent updated ${existing.caseCode} to ${nextStage}.`,
    });

    return NextResponse.json({ recoveryCase: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
