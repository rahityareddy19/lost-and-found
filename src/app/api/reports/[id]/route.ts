import { NextResponse, connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { withApiHandler } from "@/lib/api-helpers";
import { getReportDetail } from "@/lib/services/report-detail-service";
import { parseReportRef } from "@/lib/services/report-visibility";

interface ReportRouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/reports/[id] — item detail by id or report code. Hidden or deleted
 * reports 404 unless the viewer owns them or is staff; handover details and
 * the full agent timeline are limited to owners, match participants and staff.
 */
export const GET = withApiHandler(
  async (_req: Request, ctx: ReportRouteContext): Promise<Response> => {
    await connection();
    await ensureSeeded();
    const ref = parseReportRef((await ctx.params).id);
    const viewer = await getCurrentUser();
    return NextResponse.json(await getReportDetail(ref, viewer));
  }
);
