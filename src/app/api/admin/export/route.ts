import { NextResponse } from "next/server";
import { requireStaffOrAdmin } from "@/lib/auth";
import { enforceRateLimit, withApiHandler } from "@/lib/api-helpers";
import { recordAgentLog } from "@/lib/agents/workflow";
import { AGENT_NAMES } from "@/lib/constants";
import { buildReportsCsv } from "@/lib/admin/export";
import { ADMIN_EXPORT_FILENAME, ADMIN_EXPORT_MAX_ROWS } from "@/lib/admin/constants";

/** Entity id recorded for exports by campus-wide accounts (no institution). */
const ALL_INSTITUTIONS = "ALL";

/**
 * GET /api/admin/export — downloads reports as CSV for staff.
 *
 * Cells are formula-injection safe (see `src/lib/admin/csv.ts`), rows are
 * capped at `ADMIN_EXPORT_MAX_ROWS` per report type, the response is never
 * cached or content-sniffed, and every export is written to the audit trail.
 */
export const GET = withApiHandler(async (): Promise<Response> => {
  const viewer = await requireStaffOrAdmin();
  enforceRateLimit("adminAction", viewer.id);

  const { csv, rowCount, truncated } = await buildReportsCsv(viewer);

  await recordAgentLog({
    actorId: viewer.id,
    agentName: AGENT_NAMES.ADMIN,
    action: "REPORTS_EXPORTED",
    entityType: "Institution",
    entityId: viewer.institutionId ?? ALL_INSTITUTIONS,
    summary: `Staff ${viewer.name} exported ${rowCount} reports to CSV${truncated ? " (truncated)" : ""}.`,
    metadata: { rowCount, truncated, rowLimitPerType: ADMIN_EXPORT_MAX_ROWS },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ADMIN_EXPORT_FILENAME}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Export-Truncated": String(truncated),
    },
  });
});
