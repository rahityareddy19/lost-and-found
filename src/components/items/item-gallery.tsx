"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { GlassCard, StatusBadge } from "@/components/ui";
import { ItemImage } from "@/components/item-image";
import { cn } from "@/lib/utils";
import type { ReportDetailItemDto, ReportImageDto } from "@/types/api";
import { FALLBACK_ITEM_IMAGE } from "./item-media";

const PLACEHOLDER_IMAGE: ReportImageDto = {
  id: "placeholder",
  url: FALLBACK_ITEM_IMAGE,
  fileName: "Placeholder",
  aiTags: [],
  aiSummary: null,
};

function mainImageAlt(title: string, index: number, total: number, isPlaceholder: boolean): string {
  if (isPlaceholder) return "No photo provided for this report (placeholder illustration)";
  return total > 1 ? `${title}, photo ${index + 1} of ${total}` : title;
}

/**
 * Photo viewer for a report. Thumbnails are toggle buttons ("Show image N of
 * M", `aria-pressed`) and switching photos is announced politely together
 * with the Image Agent's summary of the newly selected photo.
 */
export function ItemGallery({ item }: { item: ReportDetailItemDto }): React.ReactElement {
  const [activeIndex, setActiveIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const isPlaceholder = item.images.length === 0;
  const gallery = isPlaceholder ? [PLACEHOLDER_IMAGE] : item.images;
  const total = gallery.length;
  const safeIndex = Math.min(activeIndex, total - 1);
  const active = gallery[safeIndex];

  function selectImage(index: number): void {
    setActiveIndex(index);
    const summary = gallery[index]?.aiSummary;
    setAnnouncement(`Showing image ${index + 1} of ${total}${summary ? `. ${summary}` : ""}`);
  }

  return (
    <GlassCard className="p-4 sm:p-6 space-y-4">
      <div className="relative h-72 sm:h-80 rounded-2xl overflow-hidden bg-slate-900 border border-white/10">
        <ItemImage
          src={active.url}
          alt={mainImageAlt(item.title, safeIndex, total, isPlaceholder)}
          loading="eager"
          width={1280}
          height={960}
          sizes="(max-width: 1024px) 100vw, 58vw"
          className="w-full h-full object-contain"
        />
        <div className="absolute top-3 left-3 flex gap-2">
          <StatusBadge status={item.type} />
          <StatusBadge status={item.status} />
        </div>
      </div>

      {total > 1 && (
        <div role="group" aria-label="Report photos" className="flex gap-2 overflow-x-auto pb-1">
          {gallery.map((image, index) => {
            const selected = index === safeIndex;
            return (
              <button
                key={image.id}
                type="button"
                onClick={() => selectImage(index)}
                aria-label={`Show image ${index + 1} of ${total}`}
                aria-pressed={selected}
                className={cn(
                  "h-16 w-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer",
                  selected
                    ? "border-pink-500"
                    : "border-slate-300 dark:border-white/10 opacity-70 hover:opacity-100"
                )}
              >
                <ItemImage
                  src={image.url}
                  alt=""
                  width={160}
                  height={128}
                  sizes="80px"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {active.aiSummary && (
        <p className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3.5 py-2.5 text-xs text-cyan-800 dark:text-cyan-200 flex items-center gap-2">
          <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>
            <span className="sr-only">Image Agent summary: </span>
            {active.aiSummary}
          </span>
        </p>
      )}
    </GlassCard>
  );
}
