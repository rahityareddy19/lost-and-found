import type { CurrentUser } from "@/lib/auth";
import type { AgentName } from "@/lib/constants";
import type { AdminActionName } from "@/lib/admin/constants";
import type { AdminActionInput } from "@/lib/validation";

/** The validated payload of one specific admin action. */
export type AdminActionOf<K extends AdminActionName> = Extract<AdminActionInput, { action: K }>;

/** What the dispatcher writes to the audit trail after a handler succeeds. */
export interface AdminAuditEntry {
  action: string;
  entityType: string;
  summary: string;
  /** Defaults to the ADMIN agent. */
  agentName?: AgentName;
  metadata?: Record<string, unknown>;
}

/** Result of a successful admin action. */
export interface AdminActionOutcome {
  entityId: string;
  audit: AdminAuditEntry;
}

/** A single admin action: validated input + authorised actor in, outcome out. */
export type AdminActionHandler<K extends AdminActionName> = (
  input: AdminActionOf<K>,
  actor: CurrentUser
) => Promise<AdminActionOutcome>;

/** One handler per action name; the compiler enforces exhaustiveness. */
export type AdminActionHandlerMap = { [K in AdminActionName]: AdminActionHandler<K> };
