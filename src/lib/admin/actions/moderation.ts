import { prisma } from "@/lib/prisma";
import { AGENT_NAMES, MODERATION_STATUS, REPORT_STATUS } from "@/lib/constants";
import { conflict, notFound } from "@/lib/errors";
import { assertInInstitution } from "@/lib/admin/policy";
import { REPORT_KIND, RESOLVABLE_FLAG_STATUSES, type ADMIN_ACTIONS } from "@/lib/admin/constants";
import type { AdminActionHandler, AdminActionOf } from "./types";

type ModerationInput = AdminActionOf<typeof ADMIN_ACTIONS.MODERATE_REPORT>;

interface ModeratedReport {
  id: string;
  reportCode: string;
  institutionId: string;
  deletedAt: Date | null;
}

const moderatedReportSelect = {
  id: true,
  reportCode: true,
  institutionId: true,
  deletedAt: true,
} as const;

/** Archiving also closes the report; other decisions only change visibility. */
function moderationData(status: ModerationInput["moderationStatus"]): {
  moderationStatus: string;
  status?: string;
  archivedAt?: Date;
} {
  return status === MODERATION_STATUS.ARCHIVED
    ? { moderationStatus: status, status: REPORT_STATUS.ARCHIVED, archivedAt: new Date() }
    : { moderationStatus: status };
}

function findReport(input: ModerationInput): Promise<ModeratedReport | null> {
  const where = { id: input.reportId };
  return input.reportType === REPORT_KIND.LOST
    ? prisma.lostReport.findUnique({ where, select: moderatedReportSelect })
    : prisma.foundReport.findUnique({ where, select: moderatedReportSelect });
}

async function applyModeration(input: ModerationInput): Promise<void> {
  const where = { id: input.reportId };
  const data = moderationData(input.moderationStatus);
  if (input.reportType === REPORT_KIND.LOST) {
    await prisma.lostReport.update({ where, data });
  } else {
    await prisma.foundReport.update({ where, data });
  }
}

/** Approves, hides or archives a lost/found report in the actor's institution. */
export const moderateReport: AdminActionHandler<typeof ADMIN_ACTIONS.MODERATE_REPORT> = async (
  input,
  actor
) => {
  const report = await findReport(input);
  if (!report || report.deletedAt) throw notFound("Report not found.");
  assertInInstitution(actor, [report.institutionId], "Report not found.");

  await applyModeration(input);

  return {
    entityId: report.id,
    audit: {
      action: "REPORT_MODERATED",
      entityType: input.reportType === REPORT_KIND.LOST ? "LostReport" : "FoundReport",
      summary: `Staff ${actor.name} set ${report.reportCode} moderation to ${input.moderationStatus}.`,
      metadata: { moderationStatus: input.moderationStatus },
    },
  };
};

/** Closes an open safety flag as dismissed or actioned. */
export const resolveFlag: AdminActionHandler<typeof ADMIN_ACTIONS.RESOLVE_FLAG> = async (
  input,
  actor
) => {
  const flag = await prisma.reportFlag.findUnique({
    where: { id: input.flagId },
    select: {
      id: true,
      status: true,
      reason: true,
      lostReport: { select: { institutionId: true } },
      foundReport: { select: { institutionId: true } },
    },
  });
  if (!flag) throw notFound("Flag not found.");
  assertInInstitution(
    actor,
    [flag.lostReport?.institutionId, flag.foundReport?.institutionId],
    "Flag not found."
  );
  if (!RESOLVABLE_FLAG_STATUSES.some((status) => status === flag.status)) {
    throw conflict("This flag has already been resolved.");
  }

  await prisma.reportFlag.update({
    where: { id: flag.id },
    data: { status: input.flagStatus, resolvedById: actor.id },
  });

  return {
    entityId: flag.id,
    audit: {
      agentName: AGENT_NAMES.SAFETY,
      action: "FLAG_RESOLVED",
      entityType: "ReportFlag",
      summary: `Staff ${actor.name} marked flag "${flag.reason}" as ${input.flagStatus}.`,
      metadata: { flagStatus: input.flagStatus },
    },
  };
};
