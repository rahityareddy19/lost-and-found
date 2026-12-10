import React from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { ItemImage } from "@/components/item-image";
import { primaryImageUrl } from "@/components/items/item-media";
import type { ReportKind } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/utils";
import type { PublicReportDto } from "@/types/api";

const KIND_CLASSES: Record<ReportKind, string> = {
  LOST: "border-rose-500/25 bg-rose-500/5 hover:border-rose-400/50",
  FOUND: "border-cyan-500/25 bg-cyan-500/5 hover:border-cyan-400/50",
};

/** One side (lost or found) of a match comparison, linking to the report. */
export function MatchReportSummary({
  report,
  kind,
}: {
  report: PublicReportDto;
  kind: ReportKind;
}): React.ReactElement {
  const detail =
    kind === "LOST" ? (
      <>
        <time dateTime={report.date}>{formatDateTime(report.date)}</time> ·{" "}
        {report.color || "Any color"}
      </>
    ) : (
      report.custodyLocation || "Safe custody"
    );

  return (
    <Link
      href={`/items/${report.id}`}
      className={cn("rounded-2xl border p-3.5 flex gap-3.5 transition", KIND_CLASSES[kind])}
    >
      {/* Decorative: the heading inside this link names the item. */}
      <ItemImage
        src={primaryImageUrl(report.images)}
        alt=""
        width={192}
        height={160}
        sizes="96px"
        className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-900"
      />
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <StatusBadge status={kind} />
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
            {report.reportCode}
          </span>
        </div>
        <h3 className="font-bold text-sm truncate">{report.title}</h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
          {report.publicAreaLabel}
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{detail}</p>
      </div>
    </Link>
  );
}
