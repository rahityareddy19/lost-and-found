import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { computeWeightedMatch } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS, type MatchWeights } from "@/lib/agents/types";
import { matchWeightsSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    await connection();
    await ensureSeeded();
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const scope = url.searchParams.get("scope") || "mine"; // mine | all

    const whereClause =
      user && scope === "mine" && user.role !== "ADMIN"
        ? {
            OR: [
              { lostReport: { userId: user.id } },
              { foundReport: { userId: user.id } },
            ],
          }
        : {};

    const matches = await prisma.potentialMatch.findMany({
      where: whereClause,
      include: {
        lostReport: {
          include: { campusLocation: true, images: true, attributes: true },
        },
        foundReport: {
          include: { campusLocation: true, images: true, attributes: true },
        },
        recoveryCase: { select: { id: true, caseCode: true, stage: true } },
        verificationAttempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, score: true, outcome: true, createdAt: true },
        },
      },
      orderBy: { overallScore: "desc" },
    });

    return NextResponse.json({
      matches: matches.map((m) => ({
        id: m.id,
        overallScore: m.overallScore,
        confidenceLabel: m.confidenceLabel,
        imageScore: m.imageScore,
        categoryScore: m.categoryScore,
        colorBrandScore: m.colorBrandScore,
        descriptionScore: m.descriptionScore,
        timeScore: m.timeScore,
        locationScore: m.locationScore,
        distinctiveScore: m.distinctiveScore,
        weights: safeJsonParse<MatchWeights>(
          m.weightsSnapshot,
          DEFAULT_MATCH_WEIGHTS
        ),
        reasons: safeJsonParse<string[]>(m.reasons, []),
        explanationSummary: m.explanationSummary,
        status: m.status,
        isManualLink: m.isManualLink,
        canAct:
          !user ||
          user.role === "ADMIN" ||
          m.lostReport.userId === user.id ||
          m.foundReport.userId === user.id,
        isClaimant: user ? m.lostReport.userId === user.id : false,
        lostReport: serializeReportPublic(m.lostReport, "LOST", {
          distinctiveMarks: m.lostReport.distinctiveMarks,
          date: m.lostReport.dateLost,
          time: m.lostReport.timeLost,
        }),
        foundReport: serializeReportPublic(m.foundReport, "FOUND", {
          visibleDetails: m.foundReport.visibleDetails,
          date: m.foundReport.dateFound,
          time: m.foundReport.timeFound,
          custodyLocation: m.foundReport.custodyLocation,
          handoverPreference: m.foundReport.handoverPreference,
        }),
        recoveryCase: m.recoveryCase,
        latestAttempt: m.verificationAttempts[0] ?? null,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = matchWeightsSchema.safeParse(body.weights);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid weight configuration" },
        { status: 400 }
      );
    }

    const weights = parsed.data;
    const matches = await prisma.potentialMatch.findMany({
      include: {
        lostReport: {
          include: { campusLocation: true, images: true, attributes: true },
        },
        foundReport: {
          include: { campusLocation: true, images: true, attributes: true },
        },
      },
    });

    const recalculated = matches.map((m) => {
      const b = computeWeightedMatch(
        {
          id: m.lostReport.id,
          title: m.lostReport.title,
          category: m.lostReport.category,
          description: m.lostReport.description,
          brand: m.lostReport.brand,
          model: m.lostReport.model,
          color: m.lostReport.color,
          distinctiveText: m.lostReport.distinctiveMarks,
          date: m.lostReport.dateLost,
          latitude: m.lostReport.campusLocation.latitude,
          longitude: m.lostReport.campusLocation.longitude,
          campusLocationId: m.lostReport.campusLocationId,
          campusLocationName: m.lostReport.campusLocation.name,
          images: m.lostReport.images,
          attributes: m.lostReport.attributes,
        },
        {
          id: m.foundReport.id,
          title: m.foundReport.title,
          category: m.foundReport.category,
          description: m.foundReport.description,
          brand: m.foundReport.brand,
          model: m.foundReport.model,
          color: m.foundReport.color,
          distinctiveText: m.foundReport.visibleDetails,
          date: m.foundReport.dateFound,
          latitude: m.foundReport.campusLocation.latitude,
          longitude: m.foundReport.campusLocation.longitude,
          campusLocationId: m.foundReport.campusLocationId,
          campusLocationName: m.foundReport.campusLocation.name,
          images: m.foundReport.images,
          attributes: m.foundReport.attributes,
        },
        weights
      );
      return {
        id: m.id,
        ...b,
      };
    });

    return NextResponse.json({ recalculated, weights });
  } catch (err) {
    return handleApiError(err);
  }
}
