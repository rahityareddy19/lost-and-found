import React from "react";
import { Calendar, Lock, MapPin, ShieldCheck, Tag } from "lucide-react";
import { GlassCard } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import type { ReportDetailItemDto } from "@/types/api";

const NOT_SPECIFIED = "Not specified";
/**
 * The API returns `null` custody/handover details unless the viewer is the
 * finder, a match participant or staff (see `serializeReportPublic`).
 */
const CUSTODY_WITHHELD = "Shared with the verified owner after ownership verification.";

/** One label/value pair rendered as a `<dt>`/`<dd>` group inside a card. */
function Fact({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-3 space-y-1">
      <dt className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
        {icon}
        {label}
      </dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

/** Custody and handover details for a FOUND report, or a single withheld notice. */
function CustodyDetails({
  item,
}: {
  item: Pick<ReportDetailItemDto, "custodyLocation" | "handoverPreference">;
}): React.ReactElement {
  if (item.custodyLocation === null && item.handoverPreference === null) {
    return <p className="text-slate-800 dark:text-slate-200">{CUSTODY_WITHHELD}</p>;
  }
  return (
    <dl className="space-y-1">
      <div className="flex flex-wrap gap-1 text-slate-800 dark:text-slate-200">
        <dt className="font-bold">Current Custody:</dt>
        <dd>{item.custodyLocation || NOT_SPECIFIED}</dd>
      </div>
      <div className="flex flex-wrap gap-1 text-slate-700 dark:text-slate-300">
        <dt className="font-bold">Handover Preference:</dt>
        <dd>{item.handoverPreference || NOT_SPECIFIED}</dd>
      </div>
    </dl>
  );
}

function categoryAndBrand(item: ReportDetailItemDto): string {
  return [item.category, item.brand, item.model ? `(${item.model})` : null]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Title, description and public facts of a report. Private verification
 * details are never part of the public DTO, so nothing sensitive renders here.
 */
export function ItemOverview({ item }: { item: ReportDetailItemDto }): React.ReactElement {
  const publicCues = item.distinctiveMarks || item.visibleDetails;

  return (
    <GlassCard className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-violet-700 dark:text-violet-300">
          <span className="sr-only">Report code </span>
          {item.reportCode}
        </span>
        <span className="text-xs text-slate-600 dark:text-slate-400">
          Posted by {item.reporterDisplayName}
        </span>
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold">{item.title}</h1>
      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {item.description}
      </p>

      <dl className="grid sm:grid-cols-2 gap-3 pt-2 text-xs">
        <Fact label="Category & Brand">{categoryAndBrand(item)}</Fact>
        <Fact label="Primary Color">{item.color || NOT_SPECIFIED}</Fact>
        <Fact
          label="Privacy-Safe Campus Zone"
          icon={
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-pink-600 dark:text-pink-400" />
          }
        >
          {item.publicAreaLabel}
        </Fact>
        <Fact
          label={item.type === "LOST" ? "Date Lost" : "Date Found"}
          icon={
            <Calendar
              aria-hidden="true"
              className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400"
            />
          }
        >
          <time dateTime={item.date}>{formatDateTime(item.date)}</time>
          {item.time ? ` · ${item.time}` : ""}
        </Fact>
      </dl>

      {publicCues && (
        <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-3.5 text-xs space-y-1">
          <h2 className="font-semibold text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
            <Tag aria-hidden="true" className="h-3.5 w-3.5" /> Public Identifying Cues
          </h2>
          <p className="text-slate-800 dark:text-slate-200">{publicCues}</p>
        </div>
      )}

      {item.type === "FOUND" && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs space-y-1">
          <h2 className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" /> Custody &amp; Handover Info
          </h2>
          <CustodyDetails item={item} />
          <p className="text-slate-600 dark:text-slate-400 flex items-center gap-1 pt-1">
            <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Private ownership
            verification details are sealed and never exposed publicly.
          </p>
        </div>
      )}
    </GlassCard>
  );
}
