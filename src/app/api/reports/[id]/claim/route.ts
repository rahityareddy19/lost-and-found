import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import {
  dispatchNotification,
  ensureQuestionsForMatch,
  recordAgentLog,
} from "@/lib/agents/workflow";
import { computeWeightedMatch } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import { generateReportCode } from "@/lib/utils";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * Initiates a claim ("This might be mine" on a FoundReport) or found-report link
 * ("I found this item" on a LostReport), or opens a safe conversation.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const rl = checkRateLimit(`claim:${user.id}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many claim actions. Please wait before trying again." },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: "CLAIM" | "CONTACT";
      note?: string;
    };

    const found = await prisma.foundReport.findUnique({
      where: { id },
      include: { campusLocation: true, images: true, attributes: true },
    });

    if (found) {
      if (found.userId === user.id) {
        return NextResponse.json(
          { error: "You cannot claim your own found-item report." },
          { status: 400 }
        );
      }

      if (body.action === "CONTACT") {
        const existingConv = await prisma.conversation.findFirst({
          where: {
            OR: [
              { participantOneId: user.id, participantTwoId: found.userId },
              { participantOneId: found.userId, participantTwoId: user.id },
            ],
            subject: { contains: found.title },
          },
        });
        if (existingConv) {
          return NextResponse.json({ conversationId: existingConv.id });
        }
        const conv = await prisma.conversation.create({
          data: {
            participantOneId: user.id,
            participantTwoId: found.userId,
            subject: `Inquiry: ${found.title}`,
            messages: {
              create: {
                body: "Privacy-safe chat started. Personal contact details remain hidden. Please verify ownership before arranging handover.",
                isSystem: true,
              },
            },
          },
        });
        await dispatchNotification({
          userId: found.userId,
          type: "MESSAGE",
          title: `New inquiry on "${found.title}"`,
          message: `${user.name} sent a privacy-safe inquiry about the found item.`,
          linkUrl: `/messages?c=${conv.id}`,
        });
        return NextResponse.json({ conversationId: conv.id });
      }

      // Find or create a matching LostReport from the claimant to bind a PotentialMatch & Verification workflow
      let lost = await prisma.lostReport.findFirst({
        where: {
          userId: user.id,
          category: found.category,
          deletedAt: null,
          status: { in: ["OPEN", "MATCHED"] },
        },
        include: { campusLocation: true, images: true, attributes: true },
        orderBy: { createdAt: "desc" },
      });

      if (!lost) {
        lost = await prisma.lostReport.create({
          data: {
            reportCode: generateReportCode("LST"),
            userId: user.id,
            institutionId: found.institutionId,
            campusLocationId: found.campusLocationId,
            title: `Claim: ${found.title}`,
            category: found.category,
            description:
              body.note ||
              `Owner claim initiated for found report ${found.reportCode} (${found.title}).`,
            brand: found.brand,
            model: found.model,
            color: found.color,
            dateLost: found.dateFound,
            publicAreaLabel: found.publicAreaLabel,
            status: "MATCHED",
            moderationStatus: "APPROVED",
            aiSummary: `Auto-linked claim report for ${found.reportCode}.`,
          },
          include: { campusLocation: true, images: true, attributes: true },
        });
      }

      const existingMatch = await prisma.potentialMatch.findUnique({
        where: {
          lostReportId_foundReportId: {
            lostReportId: lost.id,
            foundReportId: found.id,
          },
        },
      });

      const breakdown = computeWeightedMatch(
        {
          id: lost.id,
          title: lost.title,
          category: lost.category,
          description: lost.description,
          brand: lost.brand,
          model: lost.model,
          color: lost.color,
          distinctiveText: lost.distinctiveMarks,
          date: lost.dateLost,
          latitude: lost.campusLocation.latitude,
          longitude: lost.campusLocation.longitude,
          campusLocationId: lost.campusLocationId,
          campusLocationName: lost.campusLocation.name,
          images: lost.images,
          attributes: lost.attributes,
        },
        {
          id: found.id,
          title: found.title,
          category: found.category,
          description: found.description,
          brand: found.brand,
          model: found.model,
          color: found.color,
          distinctiveText: found.visibleDetails,
          date: found.dateFound,
          latitude: found.campusLocation.latitude,
          longitude: found.campusLocation.longitude,
          campusLocationId: found.campusLocationId,
          campusLocationName: found.campusLocation.name,
          images: found.images,
          attributes: found.attributes,
        },
        DEFAULT_MATCH_WEIGHTS
      );

      const match =
        existingMatch ??
        (await prisma.potentialMatch.create({
          data: {
            lostReportId: lost.id,
            foundReportId: found.id,
            overallScore: Math.max(62, breakdown.overallScore),
            confidenceLabel: "POSSIBLE",
            imageScore: breakdown.imageScore,
            categoryScore: breakdown.categoryScore,
            colorBrandScore: breakdown.colorBrandScore,
            descriptionScore: breakdown.descriptionScore,
            timeScore: breakdown.timeScore,
            locationScore: breakdown.locationScore,
            distinctiveScore: breakdown.distinctiveScore,
            weightsSnapshot: JSON.stringify(DEFAULT_MATCH_WEIGHTS),
            reasons: JSON.stringify(["Owner claim initiated", ...breakdown.reasons]),
            explanationSummary: breakdown.explanationSummary,
            status: "VERIFYING",
          },
        }));

      await ensureQuestionsForMatch(match.id, found);
      await dispatchNotification({
        userId: found.userId,
        type: "VERIFICATION_REQUEST",
        title: `Ownership claim started for "${found.title}"`,
        message: `A campus user initiated ownership verification. Verification Agent is validating answers.`,
        linkUrl: `/matches`,
        dedupeKey: `claim-${match.id}-${found.userId}`,
      });

      await recordAgentLog({
        actorId: user.id,
        agentName: "VERIFICATION_AGENT",
        action: "CLAIM_INITIATED",
        entityType: "PotentialMatch",
        entityId: match.id,
        summary: `User initiated ownership verification claim on ${found.reportCode}.`,
      });

      return NextResponse.json({ matchId: match.id, redirectTo: `/verify/${match.id}` });
    }

    // Otherwise check LostReport ("I found this item" or "Contact safely")
    const lost = await prisma.lostReport.findUnique({
      where: { id },
      include: { campusLocation: true },
    });
    if (!lost) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    if (lost.userId === user.id) {
      return NextResponse.json(
        { error: "This is your own lost-item report." },
        { status: 400 }
      );
    }

    const existingConv = await prisma.conversation.findFirst({
      where: {
        OR: [
          { participantOneId: user.id, participantTwoId: lost.userId },
          { participantOneId: lost.userId, participantTwoId: user.id },
        ],
        subject: { contains: lost.title },
      },
    });
    if (existingConv) {
      return NextResponse.json({ conversationId: existingConv.id });
    }

    const conv = await prisma.conversation.create({
      data: {
        participantOneId: lost.userId,
        participantTwoId: user.id,
        subject:
          body.action === "CONTACT"
            ? `Inquiry: ${lost.title}`
            : `Found Item Lead: ${lost.title}`,
        messages: {
          create: {
            body:
              body.action === "CONTACT"
                ? "Privacy-safe chat opened. Personal phone/email stay hidden unless explicitly shared."
                : `${user.name} indicated they may have found "${lost.title}". Please verify unique details before handover at a Campus Safe Hub.`,
            isSystem: true,
          },
        },
      },
    });

    await dispatchNotification({
      userId: lost.userId,
      type: "MESSAGE",
      title: `Possible finder contacted you about "${lost.title}"`,
      message: `${user.name} reached out via privacy-safe messaging.`,
      linkUrl: `/messages?c=${conv.id}`,
    });

    return NextResponse.json({ conversationId: conv.id });
  } catch (err) {
    return handleApiError(err);
  }
}
