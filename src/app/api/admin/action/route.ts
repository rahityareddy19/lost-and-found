import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaffOrAdmin } from "@/lib/auth";
import {
  dispatchNotification,
  ensureRecoveryCaseForMatch,
  recordAgentLog,
} from "@/lib/agents/workflow";
import { computeWeightedMatch } from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const admin = await requireStaffOrAdmin();
    const body = (await req.json()) as {
      action: string;
      reportType?: "LOST" | "FOUND";
      reportId?: string;
      moderationStatus?: "APPROVED" | "HIDDEN" | "ARCHIVED";
      attemptId?: string;
      decision?: "APPROVE" | "REJECT";
      reviewNotes?: string;
      lostReportId?: string;
      foundReportId?: string;
      flagId?: string;
      flagStatus?: "DISMISSED" | "ACTION_TAKEN";
      userId?: string;
      role?: "STUDENT" | "STAFF" | "ADMIN";
      isSuspended?: boolean;
      locationId?: string;
      isActive?: boolean;
      name?: string;
      zone?: string;
      buildingCode?: string;
      isSafeHub?: boolean;
    };

    if (body.action === "moderate_report" && body.reportId && body.moderationStatus) {
      if (body.reportType === "LOST") {
        await prisma.lostReport.update({
          where: { id: body.reportId },
          data: {
            moderationStatus: body.moderationStatus,
            ...(body.moderationStatus === "ARCHIVED"
              ? { status: "ARCHIVED", archivedAt: new Date() }
              : {}),
          },
        });
      } else {
        await prisma.foundReport.update({
          where: { id: body.reportId },
          data: {
            moderationStatus: body.moderationStatus,
            ...(body.moderationStatus === "ARCHIVED"
              ? { status: "ARCHIVED", archivedAt: new Date() }
              : {}),
          },
        });
      }
      await recordAgentLog({
        actorId: admin.id,
        agentName: "ADMIN",
        action: "REPORT_MODERATED",
        entityType: body.reportType === "LOST" ? "LostReport" : "FoundReport",
        entityId: body.reportId,
        summary: `Staff ${admin.name} set moderation status to ${body.moderationStatus}.`,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "review_claim" && body.attemptId && body.decision) {
      const attempt = await prisma.verificationAttempt.findUnique({
        where: { id: body.attemptId },
        include: { match: { include: { lostReport: true, foundReport: true } } },
      });
      if (!attempt) {
        return NextResponse.json({ error: "Verification attempt not found" }, { status: 404 });
      }
      const approved = body.decision === "APPROVE";
      await prisma.verificationAttempt.update({
        where: { id: attempt.id },
        data: {
          outcome: approved ? "VERIFIED" : "NOT_VERIFIED",
          reviewedById: admin.id,
          reviewNotes: body.reviewNotes || (approved ? "Approved by campus staff" : "Declined by staff"),
        },
      });
      await prisma.potentialMatch.update({
        where: { id: attempt.matchId },
        data: { status: approved ? "VERIFIED" : "REJECTED" },
      });

      if (approved) {
        await ensureRecoveryCaseForMatch(attempt.matchId);
      }

      await dispatchNotification({
        userId: attempt.claimantId,
        type: "VERIFICATION_RESULT",
        title: approved
          ? "Staff approved your ownership claim!"
          : "Staff declined ownership claim",
        message: approved
          ? `Campus staff approved your claim for "${attempt.match.foundReport.title}". You may now schedule handover.`
          : `Campus staff could not confirm ownership for "${attempt.match.foundReport.title}".`,
        linkUrl: approved ? `/recovery` : `/matches`,
      });

      await recordAgentLog({
        actorId: admin.id,
        agentName: "ADMIN",
        action: approved ? "CLAIM_APPROVED" : "CLAIM_REJECTED",
        entityType: "VerificationAttempt",
        entityId: attempt.id,
        summary: `Staff ${admin.name} ${approved ? "approved" : "declined"} manual review claim.`,
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === "manual_match" && body.lostReportId && body.foundReportId) {
      const [lost, found] = await Promise.all([
        prisma.lostReport.findUnique({
          where: { id: body.lostReportId },
          include: { campusLocation: true, images: true, attributes: true },
        }),
        prisma.foundReport.findUnique({
          where: { id: body.foundReportId },
          include: { campusLocation: true, images: true, attributes: true },
        }),
      ]);
      if (!lost || !found) {
        return NextResponse.json({ error: "Both reports must exist" }, { status: 404 });
      }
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
      const match = await prisma.potentialMatch.upsert({
        where: {
          lostReportId_foundReportId: {
            lostReportId: lost.id,
            foundReportId: found.id,
          },
        },
        update: { isManualLink: true, status: "PENDING" },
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
          weightsSnapshot: JSON.stringify(DEFAULT_MATCH_WEIGHTS),
          reasons: JSON.stringify(["Staff manually linked", ...breakdown.reasons]),
          explanationSummary: `Manually linked by ${admin.name}. ${breakdown.explanationSummary}`,
          isManualLink: true,
        },
      });
      await dispatchNotification({
        userId: lost.userId,
        type: "POTENTIAL_MATCH",
        title: "Staff suggested a potential match",
        message: `Campus staff connected your "${lost.title}" with "${found.title}".`,
        linkUrl: `/verify/${match.id}`,
      });
      return NextResponse.json({ match });
    }

    if (body.action === "resolve_flag" && body.flagId && body.flagStatus) {
      await prisma.reportFlag.update({
        where: { id: body.flagId },
        data: { status: body.flagStatus, resolvedById: admin.id },
      });
      await recordAgentLog({
        actorId: admin.id,
        agentName: "SAFETY_AGENT",
        action: "FLAG_RESOLVED",
        entityType: "ReportFlag",
        entityId: body.flagId,
        summary: `Staff ${admin.name} marked flag as ${body.flagStatus}.`,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_user" && body.userId) {
      await prisma.user.update({
        where: { id: body.userId },
        data: {
          ...(body.role ? { role: body.role } : {}),
          ...(typeof body.isSuspended === "boolean"
            ? { isSuspended: body.isSuspended }
            : {}),
        },
      });
      await recordAgentLog({
        actorId: admin.id,
        agentName: "ADMIN",
        action: "USER_UPDATED",
        entityType: "User",
        entityId: body.userId,
        summary: `Admin ${admin.name} updated user permissions/status.`,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "create_location" && body.name && body.zone) {
      const inst = await prisma.institution.findFirst();
      if (!inst) {
        return NextResponse.json({ error: "No institution found" }, { status: 400 });
      }
      const loc = await prisma.campusLocation.create({
        data: {
          institutionId: inst.id,
          name: body.name,
          zone: body.zone,
          buildingCode: body.buildingCode || null,
          latitude: 42.359 + Math.random() * 0.004,
          longitude: -71.094 + Math.random() * 0.004,
          mapX: Math.round(20 + Math.random() * 60),
          mapY: Math.round(20 + Math.random() * 60),
          isSafeHub: Boolean(body.isSafeHub),
        },
      });
      return NextResponse.json({ location: loc });
    }

    if (body.action === "toggle_location" && body.locationId) {
      const loc = await prisma.campusLocation.findUnique({
        where: { id: body.locationId },
      });
      if (loc) {
        await prisma.campusLocation.update({
          where: { id: loc.id },
          data: {
            isSafeHub:
              typeof body.isSafeHub === "boolean" ? body.isSafeHub : !loc.isSafeHub,
            isActive:
              typeof body.isActive === "boolean" ? body.isActive : loc.isActive,
          },
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported admin action" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
