import { recordAgentLog } from "@/lib/agents/workflow";
import { AGENT_NAMES } from "@/lib/constants";
import type { CurrentUser } from "@/lib/auth";
import type { AdminActionInput } from "@/lib/validation";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import { reviewClaim } from "./claims";
import { createLocation, toggleLocation } from "./locations";
import { manualMatch } from "./manual-match";
import { moderateReport, resolveFlag } from "./moderation";
import { updateUser } from "./users";
import type { AdminActionHandler, AdminActionHandlerMap, AdminActionOutcome } from "./types";

/** Re-exported so routes need only import the dispatcher module. */
export type { AdminActionOutcome } from "./types";

/** Dispatch table: one small, focused handler per admin action. */
export const ADMIN_ACTION_HANDLERS: AdminActionHandlerMap = {
  [ADMIN_ACTIONS.MODERATE_REPORT]: moderateReport,
  [ADMIN_ACTIONS.REVIEW_CLAIM]: reviewClaim,
  [ADMIN_ACTIONS.MANUAL_MATCH]: manualMatch,
  [ADMIN_ACTIONS.RESOLVE_FLAG]: resolveFlag,
  [ADMIN_ACTIONS.UPDATE_USER]: updateUser,
  [ADMIN_ACTIONS.CREATE_LOCATION]: createLocation,
  [ADMIN_ACTIONS.TOGGLE_LOCATION]: toggleLocation,
};

/**
 * Runs a validated admin action for an already-authorised actor and writes
 * the audit-trail entry. Every action is audited here, in one place, so no
 * handler can forget to.
 */
export async function executeAdminAction(
  input: AdminActionInput,
  actor: CurrentUser
): Promise<AdminActionOutcome> {
  // TypeScript cannot correlate `input.action` with the matching handler's
  // parameter type across a union, so widen the looked-up handler once here.
  const handler = ADMIN_ACTION_HANDLERS[input.action] as AdminActionHandler<
    AdminActionInput["action"]
  >;
  const outcome = await handler(input, actor);

  await recordAgentLog({
    actorId: actor.id,
    agentName: outcome.audit.agentName ?? AGENT_NAMES.ADMIN,
    action: outcome.audit.action,
    entityType: outcome.audit.entityType,
    entityId: outcome.entityId,
    summary: outcome.audit.summary,
    metadata: { adminAction: input.action, ...outcome.audit.metadata },
  });

  return outcome;
}
