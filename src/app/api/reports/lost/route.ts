import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { lostReportSchema } from "@/lib/validation";
import { createLostReport } from "@/lib/services/report-service";

/** POST /api/reports/lost — submit a lost-item report and get its first AI matches. */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  enforceRateLimit("report", user.id, "Rate limit exceeded for report submissions. Please wait.");
  const input = await parseJsonBody(req, lostReportSchema);
  const result = await createLostReport(user, input);
  return NextResponse.json(result, { status: 201 });
});
