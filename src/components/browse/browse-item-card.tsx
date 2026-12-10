import React from "react";
import { Calendar, MapPin, Sparkles } from "lucide-react";
import { ButtonLink, GlassCard, StatusBadge } from "@/components/ui";
import { ItemImage } from "@/components/item-image";
import { primaryImageUrl } from "@/components/items/item-media";
import { REPORT_STATUS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import type { BrowseItemDto } from "@/types/api";

function detailsHref(item: BrowseItemDto): string {
  return `/items/${item.id}`;
}

/** Card used by the grid layout of the browse marketplace. */
export function BrowseGridCard({ item }: { item: BrowseItemDto }): React.ReactElement {
  return (
    <GlassCard hover className="p-4 h-full flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="relative h-44 rounded-xl overflow-hidden bg-slate-900 border border-white/10">
          {/* Decorative: the heading below names the item. */}
          <ItemImage
            src={primaryImageUrl(item.images)}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute top-2.5 left-2.5 flex gap-1.5">
            <StatusBadge status={item.type} />
            {item.status === REPORT_STATUS.RESOLVED && (
              <StatusBadge status={REPORT_STATUS.RESOLVED} />
            )}
          </div>
          {item.bestMatchConfidence !== null && (
            <p className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-950/85 border border-violet-400/40 px-2.5 py-0.5 text-xs font-bold text-violet-100 flex items-center gap-1 backdrop-blur">
              <Sparkles aria-hidden="true" className="h-3 w-3 text-pink-300" />
              {item.bestMatchConfidence}% AI Match
            </p>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-cyan-700 dark:text-cyan-300">{item.category}</span>
            <span className="font-mono">{item.reportCode}</span>
          </div>
          <h3 className="text-base font-bold line-clamp-1">{item.title}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
            {item.description}
          </p>
        </div>

        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
          <p className="flex items-center gap-1.5 truncate">
            <MapPin
              aria-hidden="true"
              className="h-3.5 w-3.5 text-pink-500 dark:text-pink-400 shrink-0"
            />
            <span className="truncate">{item.publicAreaLabel}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Calendar
              aria-hidden="true"
              className="h-3.5 w-3.5 text-violet-500 dark:text-violet-400 shrink-0"
            />
            <time dateTime={item.date}>{formatDateTime(item.date)}</time>
            {item.distanceMeters !== null && (
              <span className="text-cyan-700 dark:text-cyan-300">
                · ~{item.distanceMeters}m away
              </span>
            )}
          </p>
        </div>
      </div>

      <ButtonLink
        variant="secondary"
        href={detailsHref(item)}
        aria-label={`View details for ${item.title}`}
        className="w-full text-xs"
      >
        View Details
      </ButtonLink>
    </GlassCard>
  );
}

/** Row used by the list layout of the browse marketplace. */
export function BrowseListRow({ item }: { item: BrowseItemDto }): React.ReactElement {
  return (
    <GlassCard
      hover
      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-center gap-4 min-w-0">
        <ItemImage
          src={primaryImageUrl(item.images)}
          alt=""
          width={192}
          height={160}
          sizes="96px"
          className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-900"
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={item.type} />
            <StatusBadge status={item.status} />
            <span className="text-xs text-cyan-700 dark:text-cyan-300 font-semibold">
              {item.category}
            </span>
            {item.bestMatchConfidence !== null && (
              <span className="text-xs font-semibold text-pink-700 dark:text-pink-300">
                {item.bestMatchConfidence}% AI-Assisted Fit
              </span>
            )}
          </div>
          <h3 className="text-base font-bold truncate">{item.title}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
            {item.publicAreaLabel} · <time dateTime={item.date}>{formatDateTime(item.date)}</time>
          </p>
        </div>
      </div>
      <ButtonLink
        variant="secondary"
        href={detailsHref(item)}
        aria-label={`View details for ${item.title}`}
        className="shrink-0 text-xs"
      >
        View Details
      </ButtonLink>
    </GlassCard>
  );
}
