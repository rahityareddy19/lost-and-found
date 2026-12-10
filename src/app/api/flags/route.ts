import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { flagReportSchema } from "@/lib/validation";
import { flagReport } from "@/lib/services/flag-service";

/** POST /api/flags — ask campus staff to review a report (one open flag per report). */
export const POST = withApiHandler(async (req: Request): Promise<Response> => {
  const user = await requireUser();
  enforceRateLimit("flag", user.id, "Too many flags submitted recently. Please try again later.");
  const input = await parseJsonBody(req, flagReportSchema);
  const flag = await flagReport(user, input);
  return NextResponse.json({ flag }, { status: 201 });
});
