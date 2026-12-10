import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { haversineMeters } from "@/lib/utils";
import {
  ACTIVE_REPORT_STATUSES,
  MATCH_STATUS,
  REPORT_STATUS,
  type BrowseSort,
} from "@/lib/constants";
import type { ReportBrowseQuery } from "@/lib/validation";
import type { PublicReport, ReportViewer } from "@/lib/agents/workflow";
import { foundCardSelect, lostCardSelect, toPublicFound, toPublicLost } from "./report-projections";
import { PUBLIC_REPORT_WHERE } from "./report-visibility";

/**
 * Public browse board (`GET /api/reports`). Every filter except distance
 * ranking is pushed into the database query, and results are capped.
 */

/** Computed sort orders (closest, confidence) rank within this many most recent rows per kind. */
const COMPUTED_SORT_POOL_SIZE = 250;
/** Sort key for items without a reference location, so they sink to the end. */
const UNKNOWN_DISTANCE = Number.MAX_SAFE_INTEGER;
const START_OF_DAY_UTC = "T00:00:00.000Z";
const END_OF_DAY_UTC = "T23:59:59.999Z";

const bestMatchSelect = {
  where: { status: { not: MATCH_STATUS.REJECTED } },
  select: { overallScore: true, confidenceLabel: true },
  orderBy: { overallScore: "desc" },
  take: 1,
} as const;

const lostBrowseSelect = {
  ...lostCardSelect,
  matches: bestMatchSelect,
} as const satisfies Prisma.LostReportSelect;

const foundBrowseSelect = {
  ...foundCardSelect,
  matches: bestMatchSelect,
} as const satisfies Prisma.FoundReportSelect;

export interface BrowseItem extends PublicReport {
  bestMatchConfidence: number | null;
  bestMatchLabel: string | null;
  distanceMeters: number | null;
}

export interface BrowseResult {
  items: BrowseItem[];
  /** Reports matching the filters; `items` holds at most `limit` of them. */
  total: number;
}

interface GeoPoint {
  latitude: number;
  longitude: number;
}

interface LocationScope {
  /** Hub the user picked; distances are measured from here. */
  reference: GeoPoint | null;
  campusLocationId?: string | { in: string[] };
}

type TextFilter = { contains: string };

/** Filters shared by lost and found reports (assignable to both Prisma where types). */
interface SharedReportWhere {
  deletedAt: null;
  moderationStatus: string;
  status: { in: string[] };
  category?: string;
  campusLocationId?: string | { in: string[] };
  color?: TextFilter;
  brand?: TextFilter;
  matches?: { some: { overallScore: { gte: number }; status: { not: string } } };
  OR?: Array<{
    title?: TextFilter;
    description?: TextFilter;
    category?: TextFilter;
    brand?: TextFilter;
    color?: TextFilter;
    publicAreaLabel?: TextFilter;
    reportCode?: TextFilter;
  }>;
}

interface DateRange {
  gte?: Date;
  lte?: Date;
}

function distanceBetween(a: GeoPoint, b: GeoPoint): number {
  return Math.round(haversineMeters(a.latitude, a.longitude, b.latitude, b.longitude));
}

/**
 * Turns the hub/radius filters into a location constraint. With a radius,
 * the campus locations inside it are resolved up front (a small table), so
 * the report query itself can filter by `campusLocationId IN (...)`.
 */
async function resolveLocationScope(query: ReportBrowseQuery): Promise<LocationScope> {
  if (!query.locationId) return { reference: null };

  const reference = await prisma.campusLocation.findUnique({
    where: { id: query.locationId },
    select: { latitude: true, longitude: true, institutionId: true },
  });
  if (!reference || !query.maxDistance) {
    return { reference, campusLocationId: query.locationId };
  }

  const maxDistance = query.maxDistance;
  const campusLocations = await prisma.campusLocation.findMany({
    where: { institutionId: reference.institutionId },
    select: { id: true, latitude: true, longitude: true },
  });
  const nearbyIds = campusLocations
    .filter((location) => distanceBetween(reference, location) <= maxDistance)
    .map((location) => location.id);
  return { reference, campusLocationId: { in: nearbyIds } };
}

/** Case-insensitive (SQLite LIKE) match on any public text field. */
function buildTextSearch(q: string): NonNullable<SharedReportWhere["OR"]> {
  const filter = { contains: q };
  return [
    { title: filter },
    { description: filter },
    { category: filter },
    { brand: filter },
    { color: filter },
    { publicAreaLabel: filter },
    { reportCode: filter },
  ];
}

function buildSharedWhere(query: ReportBrowseQuery, scope: LocationScope): SharedReportWhere {
  const statuses: string[] =
    query.tab === "resolved" ? [REPORT_STATUS.RESOLVED] : [...ACTIVE_REPORT_STATUSES];
  const where: SharedReportWhere = { ...PUBLIC_REPORT_WHERE, status: { in: statuses } };

  if (query.category) where.category = query.category;
  if (scope.campusLocationId) where.campusLocationId = scope.campusLocationId;
  if (query.color) where.color = { contains: query.color };
  if (query.brand) where.brand = { contains: query.brand };
  if (query.q) where.OR = buildTextSearch(query.q);
  if (query.minConfidence) {
    where.matches = {
      some: {
        overallScore: { gte: query.minConfidence },
        status: { not: MATCH_STATUS.REJECTED },
      },
    };
  }
  return where;
}

/** Inclusive calendar-day range (UTC) on the lost/found date. */
function buildDateRange(dateFrom?: string, dateTo?: string): DateRange | undefined {
  if (!dateFrom && !dateTo) return undefined;
  return {
    ...(dateFrom ? { gte: new Date(`${dateFrom}${START_OF_DAY_UTC}`) } : {}),
    ...(dateTo ? { lte: new Date(`${dateTo}${END_OF_DAY_UTC}`) } : {}),
  };
}

function toBrowseItem(
  report: PublicReport,
  bestMatch: { overallScore: number; confidenceLabel: string } | undefined,
  reference: GeoPoint | null
): BrowseItem {
  return {
    ...report,
    bestMatchConfidence: bestMatch?.overallScore ?? null,
    bestMatchLabel: bestMatch?.confidenceLabel ?? null,
    distanceMeters: reference ? distanceBetween(reference, report.campusLocation) : null,
  };
}

function newestFirst(a: BrowseItem, b: BrowseItem): number {
  return b.createdAt.getTime() - a.createdAt.getTime();
}

const COMPARATORS: Record<BrowseSort, (a: BrowseItem, b: BrowseItem) => number> = {
  recent: newestFirst,
  confidence: (a, b) =>
    (b.bestMatchConfidence ?? 0) - (a.bestMatchConfidence ?? 0) || newestFirst(a, b),
  closest: (a, b) =>
    (a.distanceMeters ?? UNKNOWN_DISTANCE) - (b.distanceMeters ?? UNKNOWN_DISTANCE) ||
    newestFirst(a, b),
};

/**
 * Lists approved, non-deleted reports for the public board with search,
 * category, location/radius, colour, brand, date and confidence filters.
 */
export async function browseReports(
  query: ReportBrowseQuery,
  viewer: ReportViewer | null
): Promise<BrowseResult> {
  const scope = await resolveLocationScope(query);
  const shared = buildSharedWhere(query, scope);
  const dateRange = buildDateRange(query.dateFrom, query.dateTo);
  const lostWhere = { ...shared, dateLost: dateRange };
  const foundWhere = { ...shared, dateFound: dateRange };
  const includeLost = query.tab !== "found";
  const includeFound = query.tab !== "lost";
  const page = {
    orderBy: { createdAt: "desc" },
    take: query.sort === "recent" ? query.limit : Math.max(query.limit, COMPUTED_SORT_POOL_SIZE),
  } as const;

  const [lostRows, foundRows, lostTotal, foundTotal] = await Promise.all([
    includeLost
      ? prisma.lostReport.findMany({ where: lostWhere, select: lostBrowseSelect, ...page })
      : Promise.resolve([]),
    includeFound
      ? prisma.foundReport.findMany({ where: foundWhere, select: foundBrowseSelect, ...page })
      : Promise.resolve([]),
    includeLost ? prisma.lostReport.count({ where: lostWhere }) : Promise.resolve(0),
    includeFound ? prisma.foundReport.count({ where: foundWhere }) : Promise.resolve(0),
  ]);

  const access = { viewer };
  const items = [
    ...lostRows.map((row) =>
      toBrowseItem(toPublicLost(row, access), row.matches[0], scope.reference)
    ),
    ...foundRows.map((row) =>
      toBrowseItem(toPublicFound(row, access), row.matches[0], scope.reference)
    ),
  ];
  items.sort(COMPARATORS[query.sort]);

  return { items: items.slice(0, query.limit), total: lostTotal + foundTotal };
}
