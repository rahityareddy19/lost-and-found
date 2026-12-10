import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaffOrAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

function csvCell(val: unknown): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET() {
  try {
    await requireStaffOrAdmin();

    const [lost, found] = await Promise.all([
      prisma.lostReport.findMany({
        include: { campusLocation: true, user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.foundReport.findMany({
        include: { campusLocation: true, user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const rows = [
      ["Type", "ReportCode", "Title", "Category", "Color", "Brand", "Status", "Moderation", "Location", "Reporter", "Date"],
      ...lost.map((l) => [
        "LOST",
        l.reportCode,
        l.title,
        l.category,
        l.color || "",
        l.brand || "",
        l.status,
        l.moderationStatus,
        l.campusLocation.name,
        l.user.name,
        l.dateLost.toISOString().slice(0, 10),
      ]),
      ...found.map((f) => [
        "FOUND",
        f.reportCode,
        f.title,
        f.category,
        f.color || "",
        f.brand || "",
        f.status,
        f.moderationStatus,
        f.campusLocation.name,
        f.user.name,
        f.dateFound.toISOString().slice(0, 10),
      ]),
    ];

    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="lost-found-detective-reports.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
