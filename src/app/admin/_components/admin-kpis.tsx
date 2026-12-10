import React from "react";
import { GlassCard } from "@/components/ui";
import type { AdminKpis as AdminKpiValues } from "@/types/admin";
import { mutedTextClassName } from "./admin-styles";

interface KpiTile {
  label: string;
  value: string;
  /** Spoken instead of the visual value when it is a placeholder. */
  srValue?: string;
  colorClassName: string;
}

function buildTiles(kpis: AdminKpiValues): KpiTile[] {
  return [
    {
      label: "Total Reports",
      value: String(kpis.totalReports),
      colorClassName: "text-slate-900 dark:text-white",
    },
    {
      label: "Open Cases",
      value: String(kpis.openCases),
      colorClassName: "text-cyan-800 dark:text-cyan-300",
    },
    {
      label: "Recoveries",
      value: String(kpis.successfulRecoveries),
      colorClassName: "text-emerald-800 dark:text-emerald-300",
    },
    {
      label: "Pending Claims",
      value: String(kpis.pendingClaims),
      colorClassName: "text-amber-800 dark:text-amber-300",
    },
    {
      label: "Open Flags",
      value: String(kpis.suspiciousActivity),
      colorClassName: "text-rose-800 dark:text-rose-300",
    },
    {
      label: "Match Accuracy",
      value: kpis.matchAccuracy === null ? "—" : `${kpis.matchAccuracy}%`,
      srValue: kpis.matchAccuracy === null ? "Not enough matches yet" : undefined,
      colorClassName: "text-violet-800 dark:text-violet-300",
    },
  ];
}

/** Six headline metrics as a description list (label → value). */
export function AdminKpis({ kpis }: { kpis: AdminKpiValues }): React.ReactElement {
  return (
    <section aria-labelledby="admin-kpis-heading">
      <h2 id="admin-kpis-heading" className="sr-only">
        Key metrics
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {buildTiles(kpis).map((tile) => (
          <GlassCard key={tile.label} className="flex flex-col-reverse p-4">
            <dt className={`mt-1 text-xs ${mutedTextClassName}`}>{tile.label}</dt>
            <dd className={`text-2xl font-extrabold ${tile.colorClassName}`}>
              {tile.srValue ? (
                <>
                  <span aria-hidden="true">{tile.value}</span>
                  <span className="sr-only">{tile.srValue}</span>
                </>
              ) : (
                tile.value
              )}
            </dd>
          </GlassCard>
        ))}
      </dl>
    </section>
  );
}
