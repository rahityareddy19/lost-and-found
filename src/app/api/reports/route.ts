import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";
import { serializeReportPublic } from "@/lib/agents/workflow";
import { haversineMeters } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    await connection();
    await ensureSeeded();
    const url = new URL(req.url);
    const tab = url.searchParams.get("tab") || "all"; // all | lost | found | resolved
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const category = url.searchParams.get("category") || "";
    const locationId = url.searchParams.get("locationId") || "";
    const color = (url.searchParams.get("color") || "").trim().toLowerCase();
    const brand = (url.searchParams.get("brand") || "").trim().toLowerCase();
    const dateFrom = url.searchParams.get("dateFrom");
    const dateTo = url.searchParams.get("dateTo");
    const minConfidence = Number(url.searchParams.get("minConfidence") || "0");
    const maxDistanceMeters = Number(url.searchParams.get("maxDistance") || "0");
    const sort = url.searchParams.get("sort") || "recent"; // recent | closest | confidence

    const refLocation = locationId
      ? await prisma.campusLocation.findUnique({ where: { id: locationId } })
      : null;

    const statusFilter =
      tab === "resolved"
        ? { in: ["RESOLVED"] }
        : { in: ["OPEN", "MATCHED", "IN_RECOVERY"] };

    const includeLost = tab === "all" || tab === "lost" || tab === "resolved";
    const includeFound = tab === "all" || tab === "found" || tab === "resolved";

    const [lostRows, foundRows] = await Promise.all([
      includeLost
        ? prisma.lostReport.findMany({
            where: {
              deletedAt: null,
              moderationStatus: "APPROVED",
              status: statusFilter,
              ...(category ? { category } : {}),
            },
            include: {
              campusLocation: true,
              images: true,
              matches: {
                select: { overallScore: true, confidenceLabel: true },
                orderBy: { overallScore: "desc" },
                take: 1,
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      includeFound
        ? prisma.foundReport.findMany({
            where: {
              deletedAt: null,
              moderationStatus: "APPROVED",
              status: statusFilter,
              ...(category ? { category } : {}),
            },
            include: {
              campusLocation: true,
              images: true,
              matches: {
                select: { overallScore: true, confidenceLabel: true },
                orderBy: { overallScore: "desc" },
                take: 1,
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
    ]);

    type BrowseItem = ReturnType<typeof serializeReportPublic> & {
      bestMatchConfidence: number | null;
      bestMatchLabel: string | null;
      distanceMeters: number | null;
    };

    const items: BrowseItem[] = [];

    for (const l of lostRows) {
      const dist = refLocation
        ? Math.round(
            haversineMeters(
              refLocation.latitude,
              refLocation.longitude,
              l.campusLocation.latitude,
              l.campusLocation.longitude
            )
          )
        : null;
      const best = l.matches[0];
      items.push({
        ...serializeReportPublic(l, "LOST", {
          distinctiveMarks: l.distinctiveMarks,
          date: l.dateLost,
          time: l.timeLost,
          rewardInfo: l.rewardInfo,
        }),
        bestMatchConfidence: best ? best.overallScore : null,
        bestMatchLabel: best ? best.confidenceLabel : null,
        distanceMeters: dist,
      });
    }

    for (const f of foundRows) {
      const dist = refLocation
        ? Math.round(
            haversineMeters(
              refLocation.latitude,
              refLocation.longitude,
              f.campusLocation.latitude,
              f.campusLocation.longitude
            )
          )
        : null;
      const best = f.matches[0];
      items.push({
        ...serializeReportPublic(f, "FOUND", {
          visibleDetails: f.visibleDetails,
          date: f.dateFound,
          time: f.timeFound,
          custodyLocation: f.custodyLocation,
          handoverPreference: f.handoverPreference,
          canDeliverToSecurity: f.canDeliverToSecurity,
        }),
        bestMatchConfidence: best ? best.overallScore : null,
        bestMatchLabel: best ? best.confidenceLabel : null,
        distanceMeters: dist,
      });
    }

    const filtered = items.filter((item) => {
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.brand ?? ""} ${item.color ?? ""} ${item.publicAreaLabel} ${item.reportCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (color && !(item.color || "").toLowerCase().includes(color)) return false;
      if (brand && !(item.brand || "").toLowerCase().includes(brand)) return false;
      if (locationId && !maxDistanceMeters && item.campusLocationId !== locationId) {
        return false;
      }
      if (maxDistanceMeters > 0 && item.distanceMeters !== null) {
        if (item.distanceMeters > maxDistanceMeters) return false;
      }
      if (dateFrom) {
        if (new Date(item.date) < new Date(dateFrom)) return false;
      }
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        if (new Date(item.date) > end) return false;
      }
      if (minConfidence > 0) {
        if ((item.bestMatchConfidence ?? 0) < minConfidence) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "confidence") {
        return (b.bestMatchConfidence ?? 0) - (a.bestMatchConfidence ?? 0);
      }
      if (sort === "closest") {
        return (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json({ items: filtered, total: filtered.length });
  } catch (err) {
    return handleApiError(err);
  }
}
