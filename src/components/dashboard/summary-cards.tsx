import React from "react";
import { GlassCard } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { DashboardSummaryDto } from "@/types/api";

const SUMMARY_TILES: ReadonlyArray<{
  key: keyof DashboardSummaryDto;
  label: string;
  accent: string;
  border: string;
}> = [
  {
    key: "activeLost",
    label: "Active Lost Reports",
    accent: "text-rose-600 dark:text-rose-400",
    border: "border-rose-500/25",
  },
  {
    key: "foundReports",
    label: "Found Reports",
    accent: "text-cyan-700 dark:text-cyan-400",
    border: "border-cyan-500/25",
  },
  {
    key: "potentialMatches",
    label: "Potential Matches",
    accent: "text-violet-600 dark:text-violet-400",
    border: "border-violet-500/25",
  },
  {
    key: "successfulRecoveries",
    label: "Successful Recoveries",
    accent: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-500/25",
  },
];

/**
 * Four headline counts as a description list (label = `dt`, count = `dd`);
 * the count is visually placed first with `order-first`.
 */
export function SummaryCards({ summary }: { summary: DashboardSummaryDto }): React.ReactElement {
  return (
    <section aria-labelledby="dashboard-summary-heading">
      <h2 id="dashboard-summary-heading" className="sr-only">
        Summary
      </h2>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {SUMMARY_TILES.map((tile) => (
          <GlassCard key={tile.key} className={cn("flex flex-col", tile.border)}>
            <dt className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1">
              {tile.label}
            </dt>
            <dd className={cn("order-first text-3xl font-extrabold", tile.accent)}>
              {summary[tile.key]}
            </dd>
          </GlassCard>
        ))}
      </dl>
    </section>
  );
}
