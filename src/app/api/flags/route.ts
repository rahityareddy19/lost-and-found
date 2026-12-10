import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { flagReportSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordAgentLog } from "@/lib/agents/workflow";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`flag:${user.id}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many flags submitted recently." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = flagReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid flag details" },
        { status: 400 }
      );
    }

    const { reportType, reportId, reason, details } = parsed.data;
    const flag = await prisma.reportFlag.create({
      data: {
        reporterId: user.id,
        lostReportId: reportType === "LOST" ? reportId : null,
        foundReportId: reportType === "FOUND" ? reportId : null,
        reason,
        details: details || null,
        status: "OPEN",
      },
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "SAFETY_AGENT",
      action: "REPORT_FLAGGED",
      entityType: "ReportFlag",
      entityId: flag.id,
      summary: `Trust & Safety Agent queued a user flag (${reason}) for campus staff review.`,
    });

    return NextResponse.json({ flag }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
