import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { scopeInstitutionId } from "@/lib/admin/policy";
import { toCsv, type CsvValue } from "@/lib/admin/csv";
import { ADMIN_EXPORT_MAX_ROWS, REPORT_KIND } from "@/lib/admin/constants";

/** Column order of the staff report export. */
export const REPORT_EXPORT_HEADER = [
  "Type",
  "ReportCode",
  "Title",
  "Category",
  "Color",
  "Brand",
  "Status",
  "Moderation",
  "Location",
  "Reporter",
  "Date",
] as const;

/** Result of building the reports CSV. */
export interface ReportExport {
  csv: string;
  /** Data rows written (header excluded). */
  rowCount: number;
  /** True when at least one report type hit `ADMIN_EXPORT_MAX_ROWS`. */
  truncated: boolean;
}

const exportSelect = {
  reportCode: true,
  title: true,
  category: true,
  color: true,
  brand: true,
  status: true,
  moderationStatus: true,
  campusLocation: { select: { name: true } },
  user: { select: { name: true } },
} as const;

const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * Builds the CSV of live (not soft-deleted) reports visible to the viewer:
 * scoped to their institution, newest first, capped per report type. Only
 * public-safe columns are exported; private verification details never are.
 */
export async function buildReportsCsv(viewer: CurrentUser): Promise<ReportExport> {
  const institutionId = scopeInstitutionId(viewer);
  const where = { deletedAt: null, ...(institutionId ? { institutionId } : {}) };
  const page = { orderBy: { createdAt: "desc" as const }, take: ADMIN_EXPORT_MAX_ROWS + 1 };

  const [lost, found] = await Promise.all([
    prisma.lostReport.findMany({ where, select: { ...exportSelect, dateLost: true }, ...page }),
    prisma.foundReport.findMany({ where, select: { ...exportSelect, dateFound: true }, ...page }),
  ]);
  const truncated = lost.length > ADMIN_EXPORT_MAX_ROWS || found.length > ADMIN_EXPORT_MAX_ROWS;

  const row = (
    type: string,
    r: (typeof lost)[number] | (typeof found)[number],
    date: Date
  ): CsvValue[] => [
    type,
    r.reportCode,
    r.title,
    r.category,
    r.color,
    r.brand,
    r.status,
    r.moderationStatus,
    r.campusLocation.name,
    r.user.name,
    isoDay(date),
  ];

  const rows: CsvValue[][] = [
    ...lost.slice(0, ADMIN_EXPORT_MAX_ROWS).map((r) => row(REPORT_KIND.LOST, r, r.dateLost)),
    ...found.slice(0, ADMIN_EXPORT_MAX_ROWS).map((r) => row(REPORT_KIND.FOUND, r, r.dateFound)),
  ];

  return { csv: toCsv([[...REPORT_EXPORT_HEADER], ...rows]), rowCount: rows.length, truncated };
}
