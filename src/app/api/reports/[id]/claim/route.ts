import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { enforceRateLimit, parseJsonBody, withApiHandler } from "@/lib/api-helpers";
import { claimActionSchema } from "@/lib/validation";
import { respondToReport } from "@/lib/services/claim-service";
import { parseReportRef } from "@/lib/services/report-visibility";

interface ReportRouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/reports/[id]/claim — "This might be mine" / "I found this item"
 * (`action: "CLAIM"`) or a privacy-safe inquiry (`action: "CONTACT"`).
 * Responds with `{ matchId, redirectTo }` or `{ conversationId }`.
 */
export const POST = withApiHandler(
  async (req: Request, ctx: ReportRouteContext): Promise<Response> => {
    const user = await requireUser();
    enforceRateLimit("claim", user.id, "Too many claim actions. Please wait before trying again.");
    const ref = parseReportRef((await ctx.params).id);
    const input = await parseJsonBody(req, claimActionSchema);
    return NextResponse.json(await respondToReport(user, ref, input));
  }
);
