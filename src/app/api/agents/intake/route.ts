import { NextResponse } from "next/server";
import { runIntakeAgent } from "@/lib/agents/intelligence";
import { intakePreviewSchema } from "@/lib/validation";
import { enforceRateLimit, getClientIp, parseJsonBody, withApiHandler } from "@/lib/api-helpers";

/**
 * POST /api/agents/intake: live Intake Agent preview for a report draft.
 *
 * Deliberately public: the lost-item form shows completeness tips before the
 * reporter signs in. It is pure computation (no database access), bounded by
 * schema length limits and rate limited per IP.
 */
export const POST = withApiHandler(async (req) => {
  enforceRateLimit("intakePreview", getClientIp(req));
  const draft = await parseJsonBody(req, intakePreviewSchema);
  return NextResponse.json(runIntakeAgent(draft));
});
