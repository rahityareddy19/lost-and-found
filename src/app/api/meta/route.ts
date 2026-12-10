import { NextResponse, connection } from "next/server";
import { cacheLife } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { withApiHandler } from "@/lib/api-helpers";
import { isDemoMode } from "@/lib/env";
import { ACTIVE_REPORT_STATUSES, MATCH_STATUS, RECOVERY_STAGE } from "@/lib/constants";

/** Recovery stages that count as a successful reunion. */
const REUNITED_STAGES = [RECOVERY_STAGE.ITEM_RETURNED, RECOVERY_STAGE.CASE_CLOSED];
/** Match outcomes that count as accurate (confirmed by people, not just suggested). */
const ACCURATE_MATCH_STATUSES = [
  MATCH_STATUS.CONFIRMED,
  MATCH_STATUS.VERIFIED,
  MATCH_STATUS.RECOVERED,
];
/** Recent matches sampled to compute the average time-to-match. */
const MATCH_TIME_SAMPLE_SIZE = 200;
const MS_PER_MINUTE = 60 * 1000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const PERCENT = 100;
/** Shown when there is no data yet to compute a figure from. */
const NO_DATA_LABEL = "—";

/**
 * Illustrative landing-page figures for the hackathon demo, which ships only a
 * handful of seeded cases. Applied in demo mode only; real deployments report
 * live numbers exclusively.
 */
const DEMO_STATS_BASELINE = {
  itemsReunited: 142,
  avgMatchTime: "14 mins",
  matchAccuracy: 89,
} as const;

/** Only the fields the signup form, report forms, campus map and browse filters render. */
const institutionSelect = { id: true, name: true } as const;
const locationSelect = {
  id: true,
  name: true,
  buildingCode: true,
  zone: true,
  mapX: true,
  mapY: true,
  isSafeHub: true,
} as const;

interface MetaPayload {
  institutions: Array<{ id: string; name: string }>;
  locations: Array<{
    id: string;
    name: string;
    buildingCode: string | null;
    zone: string;
    mapX: number;
    mapY: number;
    isSafeHub: boolean;
  }>;
  stats: {
    itemsReunited: number;
    activeReports: number;
    avgMatchTime: string;
    matchAccuracy: number;
  };
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return "< 1 min";
  if (minutes < MINUTES_PER_HOUR) return `${Math.round(minutes)} mins`;
  if (minutes < MINUTES_PER_DAY) return `${Math.round(minutes / MINUTES_PER_HOUR)} hrs`;
  return `${Math.round(minutes / MINUTES_PER_DAY)} days`;
}

/** Mean minutes from a lost report being filed to its first suggested match. */
async function averageMinutesToMatch(): Promise<number | null> {
  const matches = await prisma.potentialMatch.findMany({
    select: { createdAt: true, lostReport: { select: { createdAt: true } } },
    orderBy: { createdAt: "desc" },
    take: MATCH_TIME_SAMPLE_SIZE,
  });
  if (matches.length === 0) return null;
  const totalMinutes = matches.reduce(
    (sum, m) =>
      sum + Math.max(0, m.createdAt.getTime() - m.lostReport.createdAt.getTime()) / MS_PER_MINUTE,
    0
  );
  return totalMinutes / matches.length;
}

async function describeMatchTime(demoMode: boolean): Promise<string> {
  if (demoMode) return DEMO_STATS_BASELINE.avgMatchTime;
  const avgMinutes = await averageMinutesToMatch();
  return avgMinutes === null ? NO_DATA_LABEL : formatDuration(avgMinutes);
}

/**
 * Campus metadata and landing statistics. Cached with the `minutes` profile
 * (refreshed about once a minute) because every public page requests it and
 * the data changes slowly.
 */
async function loadMeta(demoMode: boolean): Promise<MetaPayload> {
  "use cache";
  cacheLife("minutes");

  const [
    institutions,
    locations,
    reunited,
    activeLost,
    activeFound,
    totalMatches,
    accurateMatches,
  ] = await Promise.all([
    prisma.institution.findMany({ select: institutionSelect, orderBy: { name: "asc" } }),
    prisma.campusLocation.findMany({
      where: { isActive: true },
      select: locationSelect,
      orderBy: { name: "asc" },
    }),
    prisma.recoveryCase.count({ where: { stage: { in: REUNITED_STAGES } } }),
    prisma.lostReport.count({
      where: { status: { in: [...ACTIVE_REPORT_STATUSES] }, deletedAt: null },
    }),
    prisma.foundReport.count({
      where: { status: { in: [...ACTIVE_REPORT_STATUSES] }, deletedAt: null },
    }),
    prisma.potentialMatch.count(),
    prisma.potentialMatch.count({ where: { status: { in: ACCURATE_MATCH_STATUSES } } }),
  ]);

  const measuredAccuracy =
    totalMatches > 0 ? Math.round((accurateMatches / totalMatches) * PERCENT) : null;

  return {
    institutions,
    locations,
    stats: {
      itemsReunited: reunited + (demoMode ? DEMO_STATS_BASELINE.itemsReunited : 0),
      activeReports: activeLost + activeFound,
      avgMatchTime: await describeMatchTime(demoMode),
      matchAccuracy: measuredAccuracy ?? (demoMode ? DEMO_STATS_BASELINE.matchAccuracy : 0),
    },
  };
}

/** GET /api/meta: public campus metadata (institutions, locations) and stats. */
export const GET = withApiHandler(async () => {
  await connection();
  await ensureSeeded();
  return NextResponse.json(await loadMeta(isDemoMode()));
});
