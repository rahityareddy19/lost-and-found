import { NextResponse } from "next/server";
import { requireStaffOrAdmin } from "@/lib/auth";
import { withApiHandler } from "@/lib/api-helpers";
import { getAdminOverview } from "@/lib/admin/overview";
import type { AdminOverview } from "@/types/admin";

/**
 * GET /api/admin/overview — staff console read model.
 *
 * Staff-only. Data is scoped to the viewer's institution. The payload
 * includes finders' sealed verification references for claims awaiting
 * manual review (a human must compare them with the claimant's answers), so
 * it is marked `private, no-store` and never cached by browsers or proxies.
 */
export const GET = withApiHandler(async (): Promise<Response> => {
  const viewer = await requireStaffOrAdmin();
  const overview = await getAdminOverview(viewer);
  return NextResponse.json<AdminOverview>(overview, {
    headers: { "Cache-Control": "private, no-store" },
  });
});
