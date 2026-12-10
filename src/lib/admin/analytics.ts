import type { CategoryDatum, LocationDatum, TrendDatum } from "@/types/admin";
import { ADMIN_CHART_LABEL_MAX } from "@/lib/admin/constants";

/**
 * Pure aggregation helpers behind the admin charts and KPIs. They operate on
 * plain arrays so they can be unit tested without a database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/** A grouped row count, e.g. reports per category. */
export interface GroupCount<K extends string> {
  key: K;
  count: number;
}

/** Rounded percentage, or null when the denominator is zero (no fake fallback). */
export function percentage(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** Merges lost/found counts per category, largest totals first. */
export function mergeCategoryCounts(
  lost: ReadonlyArray<GroupCount<string>>,
  found: ReadonlyArray<GroupCount<string>>
): CategoryDatum[] {
  const byCategory = new Map<string, CategoryDatum>();
  const entry = (category: string): CategoryDatum => {
    const existing = byCategory.get(category);
    if (existing) return existing;
    const created = { category, lost: 0, found: 0, total: 0 };
    byCategory.set(category, created);
    return created;
  };
  for (const { key, count } of lost) {
    const row = entry(key);
    row.lost += count;
    row.total += count;
  }
  for (const { key, count } of found) {
    const row = entry(key);
    row.found += count;
    row.total += count;
  }
  return Array.from(byCategory.values()).sort((a, b) => b.total - a.total);
}

/** Truncates long names so chart axis labels stay legible. */
export function shortenLabel(label: string, max = ADMIN_CHART_LABEL_MAX): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

/** Sums lost + found report counts per location id and resolves display names. */
export function mergeLocationCounts(
  counts: ReadonlyArray<GroupCount<string>>,
  names: ReadonlyMap<string, string>
): LocationDatum[] {
  const byName = new Map<string, number>();
  for (const { key, count } of counts) {
    const name = names.get(key);
    if (!name) continue;
    byName.set(name, (byName.get(name) ?? 0) + count);
  }
  return Array.from(byName.entries())
    .map(([fullLocation, count]) => ({
      location: shortenLabel(fullLocation),
      fullLocation,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Midnight UTC of the Monday on or before `date`. */
export function startOfUtcWeek(date: Date): Date {
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
  return new Date(midnight - daysSinceMonday * DAY_MS);
}

/** First instant included in a `weeks`-long trend ending in the current week. */
export function trendWindowStart(now: Date, weeks: number): Date {
  return new Date(startOfUtcWeek(now).getTime() - (weeks - 1) * WEEK_MS);
}

const weekLabelFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Buckets match-creation and recovery-completion timestamps into weekly
 * totals for the last `weeks` weeks (oldest first). Real data only.
 */
export function buildWeeklyTrend(params: {
  matchDates: readonly Date[];
  recoveryDates: readonly Date[];
  now: Date;
  weeks: number;
}): TrendDatum[] {
  const { matchDates, recoveryDates, now, weeks } = params;
  const start = trendWindowStart(now, weeks).getTime();
  const buckets: TrendDatum[] = Array.from({ length: weeks }, (_, i) => ({
    week: i === weeks - 1 ? "This week" : weekLabelFormat.format(new Date(start + i * WEEK_MS)),
    matched: 0,
    recovered: 0,
  }));
  const bucketFor = (date: Date): TrendDatum | undefined => {
    const index = Math.floor((date.getTime() - start) / WEEK_MS);
    return index >= 0 && index < weeks ? buckets[index] : undefined;
  };
  for (const date of matchDates) {
    const bucket = bucketFor(date);
    if (bucket) bucket.matched += 1;
  }
  for (const date of recoveryDates) {
    const bucket = bucketFor(date);
    if (bucket) bucket.recovered += 1;
  }
  return buckets;
}
