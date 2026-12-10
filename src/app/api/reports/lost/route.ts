import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { lostReportSchema } from "@/lib/validation";
import { generateReportCode } from "@/lib/utils";
import {
  buildVisualSignatureVector,
  runImageIntelligenceAgent,
  runIntakeAgent,
} from "@/lib/agents/intelligence";
import {
  recordAgentLog,
  runMatchingPipelineForReport,
} from "@/lib/agents/workflow";
import { handleApiError } from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`report:${user.id}`, 12, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for report submissions. Please wait." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = lostReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lost report input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const location = await prisma.campusLocation.findUnique({
      where: { id: data.campusLocationId },
    });
    if (!location) {
      return NextResponse.json(
        { error: "Selected campus location does not exist." },
        { status: 400 }
      );
    }

    const intake = runIntakeAgent({
      title: data.title,
      category: data.category,
      description: data.description,
      brand: data.brand,
      model: data.model,
      color: data.color,
      distinctiveMarks: data.distinctiveMarks,
    });

    const institutionId = user.institutionId || location.institutionId;

    const report = await prisma.lostReport.create({
      data: {
        reportCode: generateReportCode("LST"),
        userId: user.id,
        institutionId,
        campusLocationId: location.id,
        title: data.title,
        category: data.category,
        description: data.description,
        brand: data.brand || null,
        model: data.model || null,
        color: data.color || null,
        distinctiveMarks: data.distinctiveMarks || null,
        approxValue: data.approxValue || null,
        privateNotes: data.privateNotes || null,
        dateLost: new Date(data.dateLost),
        timeLost: data.timeLost || null,
        locationDetails: data.locationDetails || null,
        publicAreaLabel: `${location.name} (${location.zone})`,
        preferredContact: data.preferredContact,
        shareContactConsent: data.shareContactConsent,
        rewardInfo: data.rewardInfo || null,
        status: "OPEN",
        moderationStatus: "APPROVED",
        aiSummary: intake.summary,
        aiKeywords: JSON.stringify(intake.extractedKeywords),
        images: {
          create: data.images.map((img) => {
            const imgAi = runImageIntelligenceAgent({
              fileName: img.fileName,
              title: data.title,
              category: data.category,
              color: data.color,
              brand: data.brand,
            });
            return {
              url: img.url,
              fileName: img.fileName,
              mimeType: img.mimeType,
              sizeBytes: img.sizeBytes,
              aiCategory: img.aiCategory || imgAi.aiCategory,
              aiColor: img.aiColor || imgAi.aiColor,
              aiBrand: img.aiBrand || imgAi.aiBrand,
              aiTags: JSON.stringify(img.aiTags || imgAi.aiTags),
              aiSummary: img.aiSummary || imgAi.aiSummary,
              visualVector: JSON.stringify(
                buildVisualSignatureVector({
                  category: data.category,
                  color: data.color,
                  brand: data.brand,
                  tags: img.aiTags || imgAi.aiTags,
                  title: data.title,
                })
              ),
            };
          }),
        },
        attributes: {
          create: intake.extractedAttributes.map((a) => ({
            key: a.key,
            value: a.value,
            isPrivate: Boolean(a.isPrivate),
            sourceAgent: "INTAKE_AGENT",
          })),
        },
      },
      include: { campusLocation: true, images: true },
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "INTAKE_AGENT",
      action: "LOST_REPORT_CREATED",
      entityType: "LostReport",
      entityId: report.id,
      summary: intake.summary,
    });

    if (data.images.length > 0) {
      await recordAgentLog({
        actorId: user.id,
        agentName: "IMAGE_AGENT",
        action: "IMAGES_ANALYZED",
        entityType: "LostReport",
        entityId: report.id,
        summary: `Image Intelligence Agent scanned ${data.images.length} uploaded photo(s) for ${report.reportCode}.`,
      });
    }

    const matches = await runMatchingPipelineForReport("LOST", report.id);
    if (matches.length > 0) {
      await prisma.lostReport.update({
        where: { id: report.id },
        data: { status: "MATCHED" },
      });
    }

    const hydratedMatches = await prisma.potentialMatch.findMany({
      where: { lostReportId: report.id },
      include: {
        foundReport: {
          select: {
            id: true,
            reportCode: true,
            title: true,
            category: true,
            publicAreaLabel: true,
            dateFound: true,
            images: { take: 1, select: { url: true } },
          },
        },
      },
      orderBy: { overallScore: "desc" },
      take: 3,
    });

    return NextResponse.json(
      {
        report: {
          id: report.id,
          reportCode: report.reportCode,
          title: report.title,
          aiSummary: report.aiSummary,
          intake,
        },
        matches: hydratedMatches,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
