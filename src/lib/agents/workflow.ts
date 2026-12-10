import { prisma } from "@/lib/prisma";
import { generateReportCode, safeJsonParse } from "@/lib/utils";
import {
  computeWeightedMatch,
  generateVerificationQuestions,
  type MatchableReport,
} from "./intelligence";
import { DEFAULT_MATCH_WEIGHTS, type MatchWeights } from "./types";

/**
 * AGENT 5: NOTIFICATION AGENT
 * Creates deduplicated in-app notifications and records simulated email/push delivery events.
 */
export async function dispatchNotification(input: {
  userId: string;
  type:
    | "POTENTIAL_MATCH"
    | "VERIFICATION_REQUEST"
    | "VERIFICATION_RESULT"
    | "MESSAGE"
    | "RECOVERY_UPDATE"
    | "ADMIN_REVIEW";
  title: string;
  message: string;
  linkUrl?: string;
  dedupeKey?: string;
}) {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    });
    if (existing) return existing;
  }

  const notif = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      linkUrl: input.linkUrl,
      channel: "IN_APP",
      dedupeKey: input.dedupeKey,
    },
  });

  // Record simulated external dispatch in audit log for visibility
  await prisma.auditLog.create({
    data: {
      actorId: input.userId,
      agentName: "NOTIFICATION_AGENT",
      action: "NOTIFICATION_DISPATCHED",
      entityType: "Notification",
      entityId: notif.id,
      summary: `Notification Agent alerted user (${input.type}): ${input.title}`,
      metadata: JSON.stringify({
        channels: ["IN_APP", "EMAIL_SIMULATED", "PUSH_SIMULATED"],
      }),
    },
  });

  return notif;
}

export async function recordAgentLog(input: {
  actorId?: string | null;
  agentName:
    | "INTAKE_AGENT"
    | "IMAGE_AGENT"
    | "MATCHING_AGENT"
    | "VERIFICATION_AGENT"
    | "NOTIFICATION_AGENT"
    | "RECOVERY_AGENT"
    | "SAFETY_AGENT"
    | "USER"
    | "ADMIN";
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      agentName: input.agentName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    },
  });
}

function mapLostToMatchable(lost: {
  id: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  distinctiveMarks: string | null;
  dateLost: Date;
  campusLocationId: string;
  campusLocation: { name: string; latitude: number; longitude: number };
  aiKeywords: string | null;
  images: Array<{
    aiTags: string | null;
    aiColor: string | null;
    aiCategory: string | null;
    aiBrand: string | null;
    visualVector: string | null;
  }>;
  attributes: Array<{ key: string; value: string; isPrivate: boolean }>;
}): MatchableReport {
  return {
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
    aiKeywords: lost.aiKeywords,
    images: lost.images,
    attributes: lost.attributes,
  };
}

function mapFoundToMatchable(found: {
  id: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  visibleDetails: string | null;
  dateFound: Date;
  campusLocationId: string;
  campusLocation: { name: string; latitude: number; longitude: number };
  aiKeywords: string | null;
  images: Array<{
    aiTags: string | null;
    aiColor: string | null;
    aiCategory: string | null;
    aiBrand: string | null;
    visualVector: string | null;
  }>;
  attributes: Array<{ key: string; value: string; isPrivate: boolean }>;
}): MatchableReport {
  return {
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
    aiKeywords: found.aiKeywords,
    images: found.images,
    attributes: found.attributes,
  };
}

/**
 * Runs Matching Agent for a newly submitted LostReport or FoundReport
 * against open reports of the opposite type.
 */
export async function runMatchingPipelineForReport(
  type: "LOST" | "FOUND",
  reportId: string,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
) {
  const createdMatches = [];

  if (type === "LOST") {
    const lost = await prisma.lostReport.findUnique({
      where: { id: reportId },
      include: { campusLocation: true, images: true, attributes: true },
    });
    if (!lost) return [];

    const candidates = await prisma.foundReport.findMany({
      where: {
        status: { in: ["OPEN", "MATCHED"] },
        moderationStatus: "APPROVED",
        deletedAt: null,
        userId: { not: lost.userId },
      },
      include: { campusLocation: true, images: true, attributes: true },
    });

    const lostMatchable = mapLostToMatchable(lost);
    for (const found of candidates) {
      const breakdown = computeWeightedMatch(
        lostMatchable,
        mapFoundToMatchable(found),
        weights
      );
      if (breakdown.overallScore < 35) continue;

      const match = await prisma.potentialMatch.upsert({
        where: {
          lostReportId_foundReportId: {
            lostReportId: lost.id,
            foundReportId: found.id,
          },
        },
        update: {
          overallScore: breakdown.overallScore,
          confidenceLabel: breakdown.confidenceLabel,
          imageScore: breakdown.imageScore,
          categoryScore: breakdown.categoryScore,
          colorBrandScore: breakdown.colorBrandScore,
          descriptionScore: breakdown.descriptionScore,
          timeScore: breakdown.timeScore,
          locationScore: breakdown.locationScore,
          distinctiveScore: breakdown.distinctiveScore,
          weightsSnapshot: JSON.stringify(weights),
          reasons: JSON.stringify(breakdown.reasons),
          explanationSummary: breakdown.explanationSummary,
        },
        create: {
          lostReportId: lost.id,
          foundReportId: found.id,
          overallScore: breakdown.overallScore,
          confidenceLabel: breakdown.confidenceLabel,
          imageScore: breakdown.imageScore,
          categoryScore: breakdown.categoryScore,
          colorBrandScore: breakdown.colorBrandScore,
          descriptionScore: breakdown.descriptionScore,
          timeScore: breakdown.timeScore,
          locationScore: breakdown.locationScore,
          distinctiveScore: breakdown.distinctiveScore,
          weightsSnapshot: JSON.stringify(weights),
          reasons: JSON.stringify(breakdown.reasons),
          explanationSummary: breakdown.explanationSummary,
          status: "PENDING",
        },
      });

      await ensureQuestionsForMatch(match.id, found);
      createdMatches.push(match);

      if (breakdown.overallScore >= 48) {
        await dispatchNotification({
          userId: lost.userId,
          type: "POTENTIAL_MATCH",
          title: `Potential match found (${breakdown.overallScore}%)`,
          message: `AI-assisted match between your "${lost.title}" and found "${found.title}". Verify ownership to proceed.`,
          linkUrl: `/matches`,
          dedupeKey: `match-${match.id}-${lost.userId}`,
        });
        await dispatchNotification({
          userId: found.userId,
          type: "POTENTIAL_MATCH",
          title: `Possible owner match (${breakdown.overallScore}%)`,
          message: `Your found "${found.title}" may match a lost report "${lost.title}".`,
          linkUrl: `/matches`,
          dedupeKey: `match-${match.id}-${found.userId}`,
        });
      }
    }

    await recordAgentLog({
      actorId: lost.userId,
      agentName: "MATCHING_AGENT",
      action: "MATCH_SCAN_COMPLETED",
      entityType: "LostReport",
      entityId: lost.id,
      summary: `Matching Agent found ${createdMatches.length} possible found-item report(s) for "${lost.title}".`,
    });
  } else {
    const found = await prisma.foundReport.findUnique({
      where: { id: reportId },
      include: { campusLocation: true, images: true, attributes: true },
    });
    if (!found) return [];

    const candidates = await prisma.lostReport.findMany({
      where: {
        status: { in: ["OPEN", "MATCHED"] },
        moderationStatus: "APPROVED",
        deletedAt: null,
        userId: { not: found.userId },
      },
      include: { campusLocation: true, images: true, attributes: true },
    });

    const foundMatchable = mapFoundToMatchable(found);
    for (const lost of candidates) {
      const breakdown = computeWeightedMatch(
        mapLostToMatchable(lost),
        foundMatchable,
        weights
      );
      if (breakdown.overallScore < 35) continue;

      const match = await prisma.potentialMatch.upsert({
        where: {
          lostReportId_foundReportId: {
            lostReportId: lost.id,
            foundReportId: found.id,
          },
        },
        update: {
          overallScore: breakdown.overallScore,
          confidenceLabel: breakdown.confidenceLabel,
          imageScore: breakdown.imageScore,
          categoryScore: breakdown.categoryScore,
          colorBrandScore: breakdown.colorBrandScore,
          descriptionScore: breakdown.descriptionScore,
          timeScore: breakdown.timeScore,
          locationScore: breakdown.locationScore,
          distinctiveScore: breakdown.distinctiveScore,
          weightsSnapshot: JSON.stringify(weights),
          reasons: JSON.stringify(breakdown.reasons),
          explanationSummary: breakdown.explanationSummary,
        },
        create: {
          lostReportId: lost.id,
          foundReportId: found.id,
          overallScore: breakdown.overallScore,
          confidenceLabel: breakdown.confidenceLabel,
          imageScore: breakdown.imageScore,
          categoryScore: breakdown.categoryScore,
          colorBrandScore: breakdown.colorBrandScore,
          descriptionScore: breakdown.descriptionScore,
          timeScore: breakdown.timeScore,
          locationScore: breakdown.locationScore,
          distinctiveScore: breakdown.distinctiveScore,
          weightsSnapshot: JSON.stringify(weights),
          reasons: JSON.stringify(breakdown.reasons),
          explanationSummary: breakdown.explanationSummary,
          status: "PENDING",
        },
      });

      await ensureQuestionsForMatch(match.id, found);
      createdMatches.push(match);

      if (breakdown.overallScore >= 48) {
        await dispatchNotification({
          userId: lost.userId,
          type: "POTENTIAL_MATCH",
          title: `New found-item match (${breakdown.overallScore}%)`,
          message: `A newly reported "${found.title}" may match your lost "${lost.title}".`,
          linkUrl: `/matches`,
          dedupeKey: `match-${match.id}-${lost.userId}`,
        });
      }
    }

    await recordAgentLog({
      actorId: found.userId,
      agentName: "MATCHING_AGENT",
      action: "MATCH_SCAN_COMPLETED",
      entityType: "FoundReport",
      entityId: found.id,
      summary: `Matching Agent found ${createdMatches.length} possible lost-item report(s) for "${found.title}".`,
    });
  }

  return createdMatches;
}

export async function ensureQuestionsForMatch(
  matchId: string,
  found: {
    category: string;
    privateVerification: string;
    visibleDetails: string | null;
    locationDetails: string | null;
    title: string;
  }
) {
  const existing = await prisma.verificationQuestion.count({
    where: { matchId },
  });
  if (existing > 0) return;

  const generated = generateVerificationQuestions({
    category: found.category,
    privateVerification: found.privateVerification,
    visibleDetails: found.visibleDetails,
    locationDetails: found.locationDetails,
    title: found.title,
  });

  await prisma.verificationQuestion.createMany({
    data: generated.map((q, idx) => ({
      matchId,
      questionText: q.questionText,
      expectedKeywords: JSON.stringify(q.expectedKeywords),
      hint: q.hint,
      orderIndex: idx,
    })),
  });

  await recordAgentLog({
    agentName: "VERIFICATION_AGENT",
    action: "QUESTIONS_GENERATED",
    entityType: "PotentialMatch",
    entityId: matchId,
    summary: `Verification Agent generated ${generated.length} private ownership question(s).`,
  });
}

export async function ensureRecoveryCaseForMatch(matchId: string) {
  const existing = await prisma.recoveryCase.findUnique({
    where: { matchId },
  });
  if (existing) return existing;

  const match = await prisma.potentialMatch.findUnique({
    where: { id: matchId },
    include: {
      lostReport: { include: { campusLocation: true } },
      foundReport: { include: { campusLocation: true } },
    },
  });
  if (!match) return null;

  const safeHub = await prisma.campusLocation.findFirst({
    where: {
      institutionId: match.lostReport.institutionId,
      isSafeHub: true,
      isActive: true,
    },
  });

  const rec = await prisma.recoveryCase.create({
    data: {
      caseCode: generateReportCode("REC"),
      matchId,
      ownerId: match.lostReport.userId,
      finderId: match.foundReport.userId,
      stage:
        match.status === "VERIFIED"
          ? "OWNERSHIP_VERIFIED"
          : match.status === "VERIFYING" || match.status === "MANUAL_REVIEW"
          ? "VERIFICATION_PENDING"
          : "MATCH_IDENTIFIED",
      handoverLocation: safeHub?.name ?? "Main Campus Security Desk",
    },
  });

  await recordAgentLog({
    agentName: "RECOVERY_AGENT",
    action: "RECOVERY_CASE_CREATED",
    entityType: "RecoveryCase",
    entityId: rec.id,
    summary: `Recovery Coordinator Agent opened case ${rec.caseCode} and recommended safe hub "${rec.handoverLocation}".`,
  });

  return rec;
}

export function serializeReportPublic(
  report: {
    id: string;
    reportCode: string;
    title: string;
    category: string;
    description: string;
    brand: string | null;
    model: string | null;
    color: string | null;
    publicAreaLabel: string;
    status: string;
    moderationStatus: string;
    aiSummary: string | null;
    aiKeywords: string | null;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    campusLocationId: string;
    campusLocation: {
      id: string;
      name: string;
      zone: string;
      mapX: number;
      mapY: number;
      latitude: number;
      longitude: number;
      isSafeHub: boolean;
    };
    images: Array<{
      id: string;
      url: string;
      fileName: string;
      aiTags: string | null;
      aiColor: string | null;
      aiSummary: string | null;
    }>;
  },
  type: "LOST" | "FOUND",
  extras?: {
    distinctiveMarks?: string | null;
    visibleDetails?: string | null;
    date?: Date;
    time?: string | null;
    custodyLocation?: string;
    handoverPreference?: string;
    canDeliverToSecurity?: boolean;
    rewardInfo?: string | null;
  }
) {
  return {
    id: report.id,
    type,
    reportCode: report.reportCode,
    title: report.title,
    category: report.category,
    description: report.description,
    brand: report.brand,
    model: report.model,
    color: report.color,
    publicAreaLabel: report.publicAreaLabel,
    status: report.status,
    moderationStatus: report.moderationStatus,
    aiSummary: report.aiSummary,
    aiKeywords: safeJsonParse<string[]>(report.aiKeywords, []),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    userId: report.userId,
    campusLocationId: report.campusLocationId,
    campusLocation: report.campusLocation,
    images: report.images.map((img) => ({
      id: img.id,
      url: img.url,
      fileName: img.fileName,
      aiTags: safeJsonParse<string[]>(img.aiTags, []),
      aiColor: img.aiColor,
      aiSummary: img.aiSummary,
    })),
    distinctiveMarks: extras?.distinctiveMarks ?? null,
    visibleDetails: extras?.visibleDetails ?? null,
    date: extras?.date ?? report.createdAt,
    time: extras?.time ?? null,
    custodyLocation: extras?.custodyLocation ?? null,
    handoverPreference: extras?.handoverPreference ?? null,
    canDeliverToSecurity: extras?.canDeliverToSecurity ?? null,
    rewardInfo: extras?.rewardInfo ?? null,
  };
}
