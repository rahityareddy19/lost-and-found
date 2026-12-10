import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { foundReportSchema } from "@/lib/validation";
import { createFoundReport } from "@/lib/services/report-service";

/** POST /api/reports/found — submit a found-item report and get its first AI matches. */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  enforceRateLimit("report", user.id, "Rate limit exceeded for report submissions. Please wait.");
  const input = await parseJsonBody(req, foundReportSchema);
  const result = await createFoundReport(user, input);
  return NextResponse.json(result, { status: 201 });
});
