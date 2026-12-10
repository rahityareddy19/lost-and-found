import { NextResponse, connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { parseSearchParams, withApiHandler } from "@/lib/api-helpers";
import { reportBrowseQuerySchema } from "@/lib/validation";
import { browseReports } from "@/lib/services/report-browse-service";

/**
 * GET /api/reports — public browse board. Only approved, non-deleted reports
 * are listed; filters are validated and results capped at `limit`.
 */
export const GET = withApiHandler(async (req: Request): Promise<Response> => {
  await connection();
  await ensureSeeded();
  const query = parseSearchParams(req, reportBrowseQuerySchema);
  const viewer = await getCurrentUser();
  return NextResponse.json(await browseReports(query, viewer));
});
