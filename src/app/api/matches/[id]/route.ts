import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  ensureRecoveryCaseForMatch,
  recordAgentLog,
} from "@/lib/agents/workflow";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const { action } = (await req.json()) as {
      action: "CONFIRM" | "REJECT" | "START_VERIFICATION" | "START_RECOVERY";
    };

    const match = await prisma.potentialMatch.findUnique({
      where: { id },
      include: {
        lostReport: true,
        foundReport: true,
      },
    });
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    const isParticipant =
      user.role === "ADMIN" ||
      user.role === "STAFF" ||
      match.lostReport.userId === user.id ||
      match.foundReport.userId === user.id;

    if (!isParticipant) {
      return NextResponse.json(
        { error: "You are not authorized to update this match." },
        { status: 403 }
      );
    }

    if (action === "CONFIRM") {
      const updated = await prisma.potentialMatch.update({
        where: { id },
        data: { status: "CONFIRMED" },
      });
      await ensureQuestionsForMatch(id, match.foundReport);
      await dispatchNotification({
        userId:
          user.id === match.lostReport.userId
            ? match.foundReport.userId
            : match.lostReport.userId,
        type: "POTENTIAL_MATCH",
        title: "Match confirmed by other party",
        message: `Your match for "${match.lostReport.title}" was marked as confirmed. Complete verification to unlock recovery.`,
        linkUrl: `/verify/${id}`,
      });
      await recordAgentLog({
        actorId: user.id,
        agentName: "USER",
        action: "MATCH_CONFIRMED",
        entityType: "PotentialMatch",
        entityId: id,
        summary: `${user.name} confirmed potential match between ${match.lostReport.reportCode} and ${match.foundReport.reportCode}.`,
      });
      return NextResponse.json({ match: updated });
    }

    if (action === "REJECT") {
      const updated = await prisma.potentialMatch.update({
        where: { id },
        data: { status: "REJECTED" },
      });
      await recordAgentLog({
        actorId: user.id,
        agentName: "USER",
        action: "MATCH_REJECTED",
        entityType: "PotentialMatch",
        entityId: id,
        summary: `${user.name} rejected match ${id} as not a fit.`,
      });
      return NextResponse.json({ match: updated });
    }

    if (action === "START_VERIFICATION") {
      const updated = await prisma.potentialMatch.update({
        where: { id },
        data: { status: "VERIFYING" },
      });
      await ensureQuestionsForMatch(id, match.foundReport);
      return NextResponse.json({ match: updated, redirectTo: `/verify/${id}` });
    }

    if (action === "START_RECOVERY") {
      if (match.status !== "VERIFIED" && user.role !== "ADMIN" && user.role !== "STAFF") {
        return NextResponse.json(
          { error: "Ownership verification must be completed before starting recovery." },
          { status: 400 }
        );
      }
      const recovery = await ensureRecoveryCaseForMatch(id);
      return NextResponse.json({ recovery, redirectTo: `/recovery/${recovery?.id}` });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
