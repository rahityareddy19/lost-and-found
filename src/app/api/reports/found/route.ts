import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { foundReportSchema } from "@/lib/validation";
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
    const parsed = foundReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid found report input" },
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
      distinctiveMarks: data.visibleDetails,
    });

    const institutionId = user.institutionId || location.institutionId;

    const report = await prisma.foundReport.create({
      data: {
        reportCode: generateReportCode("FND"),
        userId: user.id,
        institutionId,
        campusLocationId: location.id,
        title: data.title,
        category: data.category,
        description: data.description,
        brand: data.brand || null,
        model: data.model || null,
        color: data.color || null,
        visibleDetails: data.visibleDetails || null,
        privateVerification: data.privateVerification,
        dateFound: new Date(data.dateFound),
        timeFound: data.timeFound || null,
        locationDetails: data.locationDetails || null,
        publicAreaLabel: `${location.name} (${location.zone})`,
        custodyLocation: data.custodyLocation,
        handoverPreference: data.handoverPreference,
        canDeliverToSecurity: data.canDeliverToSecurity,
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
          create: [
            ...intake.extractedAttributes.map((a) => ({
              key: a.key,
              value: a.value,
              isPrivate: false,
              sourceAgent: "INTAKE_AGENT",
            })),
            {
              key: "private_verification_stored",
              value: "Encrypted/Private verification reference recorded",
              isPrivate: true,
              sourceAgent: "VERIFICATION_AGENT",
            },
          ],
        },
      },
      include: { campusLocation: true, images: true },
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "INTAKE_AGENT",
      action: "FOUND_REPORT_CREATED",
      entityType: "FoundReport",
      entityId: report.id,
      summary: intake.summary,
    });

    const matches = await runMatchingPipelineForReport("FOUND", report.id);
    if (matches.length > 0) {
      await prisma.foundReport.update({
        where: { id: report.id },
        data: { status: "MATCHED" },
      });
    }

    const hydratedMatches = await prisma.potentialMatch.findMany({
      where: { foundReportId: report.id },
      include: {
        lostReport: {
          select: {
            id: true,
            reportCode: true,
            title: true,
            category: true,
            publicAreaLabel: true,
            dateLost: true,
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
