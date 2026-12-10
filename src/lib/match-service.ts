import type { Conversation, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { conflict } from "@/lib/errors";
import { MODERATION_STATUS, NOTIFICATION_TYPE, ROLES, type MatchStatus } from "@/lib/constants";
import { dispatchNotification } from "@/lib/agents/workflow";

/**
 * Database helpers shared by the match, verification, recovery and messaging
 * routes. The decisions themselves live in `src/lib/state-machines.ts`; these
 * helpers only persist them safely.
 */

/** Reports that may appear in match listings: approved by moderation and not deleted. */
export const VISIBLE_REPORT_FILTER = {
  moderationStatus: MODERATION_STATUS.APPROVED,
  deletedAt: null,
} as const;

/** Compact recovery-case summary embedded in match responses. */
export const RECOVERY_CASE_SUMMARY_SELECT = {
  id: true,
  caseCode: true,
  stage: true,
} as const satisfies Prisma.RecoveryCaseSelect;

/**
 * Atomically moves a match to `to` only if it is still in one of `from`
 * (compare-and-set), so concurrent requests cannot both apply a transition.
 * Throws a 409 when the match changed in the meantime.
 */
export async function transitionMatchStatus(
  matchId: string,
  from: readonly string[],
  to: MatchStatus,
  client: Prisma.TransactionClient = prisma
): Promise<void> {
  const { count } = await client.potentialMatch.updateMany({
    where: { id: matchId, status: { in: [...from] } },
    data: { status: to },
  });
  if (count === 0) {
    throw conflict("This match was updated by someone else. Refresh and try again.");
  }
}

interface ConversationMatch {
  id: string;
  lostReport: { userId: string; title: string };
  foundReport: { userId: string };
}

/**
 * Returns the privacy-safe owner/finder conversation for a match, creating it
 * (optionally with an opening system message) when it does not exist yet.
 */
export async function ensureMatchConversation(
  match: ConversationMatch,
  systemMessage?: string
): Promise<Conversation> {
  const existing = await prisma.conversation.findFirst({ where: { matchId: match.id } });
  if (existing) return existing;
  return prisma.conversation.create({
    data: {
      matchId: match.id,
      participantOneId: match.lostReport.userId,
      participantTwoId: match.foundReport.userId,
      subject: `Recovery: ${match.lostReport.title}`,
      ...(systemMessage ? { messages: { create: { body: systemMessage, isSystem: true } } } : {}),
    },
  });
}

/** Notification sent to every active staff and admin account. */
export interface StaffAlert {
  title: string;
  message: string;
  linkUrl: string;
  /** Builds a per-recipient dedupe key so repeated reports do not spam staff. */
  dedupeKey?: (staffId: string) => string;
}

/** Fans a review alert out to campus staff and administrators. */
export async function notifyStaff(alert: StaffAlert): Promise<void> {
  const staff = await prisma.user.findMany({
    where: { role: { in: [ROLES.STAFF, ROLES.ADMIN] }, isSuspended: false },
    select: { id: true },
  });
  await Promise.all(
    staff.map((member) =>
      dispatchNotification({
        userId: member.id,
        type: NOTIFICATION_TYPE.ADMIN_REVIEW,
        title: alert.title,
        message: alert.message,
        linkUrl: alert.linkUrl,
        dedupeKey: alert.dedupeKey?.(member.id),
      })
    )
  );
}
