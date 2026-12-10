import React from "react";
import Link from "next/link";
import { GlassCard, StatusBadge } from "@/components/ui";
import { ItemImage } from "@/components/item-image";
import { primaryImageUrl } from "@/components/items/item-media";
import type { PublicReportDto } from "@/types/api";
import { SectionHeader } from "./section-header";

/** The signed-in user's six most recent lost/found reports. */
export function RecentReportsCard({ reports }: { reports: PublicReportDto[] }): React.ReactElement {
  return (
    <GlassCard className="space-y-4">
      <SectionHeader title="Your Recent Reports" href="/browse" linkText="View Marketplace" />
      {reports.length > 0 ? (
        <ul className="grid sm:grid-cols-2 gap-3">
          {reports.map((report) => (
            <li key={report.id}>
              <Link
                href={`/items/${report.id}`}
                className="h-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-3 flex items-center gap-3 hover:border-violet-400/50 transition"
              >
                {/* Decorative: the link text names the item. */}
                <ItemImage
                  src={primaryImageUrl(report.images)}
                  alt=""
                  width={112}
                  height={112}
                  sizes="56px"
                  className="h-14 w-14 rounded-xl object-cover shrink-0 bg-slate-900"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={report.type} />
                    <StatusBadge status={report.status} />
                  </div>
                  <p className="text-sm font-semibold truncate">{report.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {report.publicAreaLabel}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          You haven&apos;t submitted any lost or found reports yet.
        </p>
      )}
    </GlassCard>
  );
}
