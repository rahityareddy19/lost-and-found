import { NextResponse } from "next/server";
import { requireAdmin, requireStaffOrAdmin } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { adminActionSchema } from "@/lib/validation";
import { ADMIN_ONLY_ACTIONS } from "@/lib/admin/constants";
import { executeAdminAction } from "@/lib/admin/actions";
import type { AdminActionResponse } from "@/types/admin";

/**
 * POST /api/admin/action — staff moderation and administration commands.
 *
 * 1. Authenticate: staff or admin (401/403 otherwise).
 * 2. Rate-limit per account (`RATE_LIMITS.adminAction`).
 * 3. Validate the body against a discriminated union (one schema per action).
 * 4. Authorise: account-management actions additionally require ADMIN.
 * 5. Dispatch to the action's handler; the dispatcher writes the audit log.
 */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const staff = await requireStaffOrAdmin();
  enforceRateLimit("adminAction", staff.id);

  const input = await parseJsonBody(req, adminActionSchema);
  const actor = ADMIN_ONLY_ACTIONS.has(input.action) ? await requireAdmin() : staff;

  const outcome = await executeAdminAction(input, actor);
  return NextResponse.json<AdminActionResponse>(
    { ok: true, action: input.action, entityId: outcome.entityId },
    { headers: { "Cache-Control": "no-store" } }
  );
});
