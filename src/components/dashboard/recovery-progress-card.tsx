import React from "react";
import Link from "next/link";
import { PackageCheck } from "lucide-react";
import { GlassCard, StatusBadge } from "@/components/ui";
import type { DashboardRecoveryCaseDto } from "@/types/api";
import { SectionHeader } from "./section-header";

const DEFAULT_HANDOVER_LOCATION = "Campus Security Desk";

/** Recovery cases the user participates in, linking to each case workflow. */
export function RecoveryProgressCard({
  cases,
}: {
  cases: DashboardRecoveryCaseDto[];
}): React.ReactElement {
  return (
    <GlassCard className="space-y-4">
      <SectionHeader
        title="Recovery Progress Timeline"
        icon={
          <PackageCheck
            aria-hidden="true"
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
          />
        }
        href="/recovery"
        linkText="Manage Handovers"
      />
      {cases.length > 0 ? (
        <ul className="space-y-3">
          {cases.map((recoveryCase) => (
            <li key={recoveryCase.id}>
              <Link
                href={`/recovery/${recoveryCase.id}`}
                className="block rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 hover:border-emerald-400/40 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    <span className="sr-only">Case </span>
                    {recoveryCase.caseCode}
                  </span>
                  <StatusBadge status={recoveryCase.stage} />
                </div>
                <p className="text-sm font-semibold mt-1">{recoveryCase.match.lostReport.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Safe Hub: {recoveryCase.handoverLocation || DEFAULT_HANDOVER_LOCATION}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-400">No active recovery cases yet.</p>
      )}
    </GlassCard>
  );
}
