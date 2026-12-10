"use client";

import React from "react";
import { GlassCard } from "@/components/ui";
import { useApiResource } from "@/components/items/use-api-resource";
import { cn } from "@/lib/utils";
import type { LandingStatsDto, MetaResponse } from "@/types/api";

const PLACEHOLDER_VALUE = "—";

interface StatTile {
  label: string;
  sub: string;
  color: string;
  format: (stats: LandingStatsDto) => string;
}

const STAT_TILES: ReadonlyArray<StatTile> = [
  {
    label: "Items Reunited",
    sub: "Verified campus returns",
    color: "text-emerald-600 dark:text-emerald-400",
    format: (stats) => `${stats.itemsReunited}+`,
  },
  {
    label: "Active Reports",
    sub: "Currently monitored by AI",
    color: "text-cyan-700 dark:text-cyan-400",
    format: (stats) => String(stats.activeReports),
  },
  {
    label: "Average Match Time",
    sub: "Automated cross-check",
    color: "text-violet-600 dark:text-violet-400",
    format: (stats) => stats.avgMatchTime,
  },
  {
    label: "Match Precision",
    sub: "AI-assisted relevance",
    color: "text-amber-700 dark:text-amber-400",
    format: (stats) => `${stats.matchAccuracy}%`,
  },
];

/**
 * Live campus statistics from `/api/meta`. Shows placeholders while loading
 * (announced via a status region) and an explicit note if the stats fail,
 * instead of silently presenting stale or invented numbers.
 */
export function StatsSection(): React.ReactElement {
  const { data, loading, error } = useApiResource<MetaResponse>("/api/meta");
  const stats = data?.stats ?? null;

  return (
    <section aria-labelledby="stats-heading" aria-busy={loading} className="space-y-3">
      <h2 id="stats-heading" className="sr-only">
        Campus impact at a glance
      </h2>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_TILES.map((tile) => (
          <GlassCard key={tile.label} className="text-center flex flex-col gap-1">
            <dt className="text-sm font-semibold">{tile.label}</dt>
            <dd className={cn("order-first text-3xl sm:text-4xl font-extrabold", tile.color)}>
              {stats ? tile.format(stats) : <span aria-hidden="true">{PLACEHOLDER_VALUE}</span>}
            </dd>
            <dd className="text-xs text-slate-600 dark:text-slate-400">{tile.sub}</dd>
          </GlassCard>
        ))}
      </dl>
      <p role="status" className="text-center text-xs text-slate-600 dark:text-slate-400">
        {loading && <span className="sr-only">Loading live campus statistics…</span>}
        {error && "Live campus statistics are temporarily unavailable."}
      </p>
    </section>
  );
}
