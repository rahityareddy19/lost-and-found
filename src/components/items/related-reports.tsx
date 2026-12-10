import React from "react";
import Link from "next/link";
import { GlassCard, StatusBadge } from "@/components/ui";
import { ItemImage } from "@/components/item-image";
import type { PublicReportDto } from "@/types/api";
import { primaryImageUrl } from "./item-media";

/** Open reports of the opposite type in the same category. */
export function RelatedReports({
  reports,
}: {
  reports: PublicReportDto[];
}): React.ReactElement | null {
  if (reports.length === 0) return null;

  return (
    <GlassCard className="p-6 space-y-3">
      <h2 className="text-base font-bold">Related Category Reports</h2>
      <ul className="space-y-2.5">
        {reports.map((report) => (
          <li key={report.id}>
            <Link
              href={`/items/${report.id}`}
              className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-white/10 p-2.5 hover:border-violet-400/40 transition"
            >
              {/* Decorative: the link text names the item. */}
              <ItemImage
                src={primaryImageUrl(report.images)}
                alt=""
                width={96}
                height={96}
                sizes="48px"
                className="h-12 w-12 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <StatusBadge status={report.type} />
                <p className="text-xs font-semibold truncate mt-0.5">{report.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {report.publicAreaLabel}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
