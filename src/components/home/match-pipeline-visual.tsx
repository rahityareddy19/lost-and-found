import React from "react";
import { CheckCircle2, Zap } from "lucide-react";
import { ItemImage } from "@/components/item-image";
import { cn } from "@/lib/utils";
import { PIPELINE_CHIPS } from "./home-content";

const DEMO_ITEM_IMAGE = "/demo-items/macbook.svg";

/** Motion only runs when the user has not asked to reduce motion. */
const FLOAT_ANIMATION = "motion-safe:animate-float-slow";
const PULSE_RING_ANIMATION = "motion-safe:animate-pulse-ring";

const TONE_CLASSES = {
  lost: { box: "border-rose-500/30 bg-rose-500/10", label: "text-rose-700 dark:text-rose-300" },
  found: { box: "border-cyan-500/30 bg-cyan-500/10", label: "text-cyan-700 dark:text-cyan-300" },
} as const;

/** Example report row (lost or found) inside the hero illustration. */
function DemoReportRow({
  tone,
  kindLabel,
  meta,
  title,
  detail,
  className,
}: {
  tone: keyof typeof TONE_CLASSES;
  kindLabel: string;
  meta: string;
  title: string;
  detail: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const toneClasses = TONE_CLASSES[tone];

  return (
    <div
      className={cn("rounded-2xl border p-3.5 flex items-center gap-3", toneClasses.box, className)}
    >
      {/* Decorative: the adjacent text names the item. */}
      <ItemImage
        src={DEMO_ITEM_IMAGE}
        alt=""
        width={128}
        height={112}
        sizes="64px"
        loading="eager"
        className="h-14 w-16 rounded-xl object-cover shrink-0 border border-white/10"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-xs font-bold uppercase", toneClasses.label)}>{kindLabel}</span>
          <span className="text-xs text-slate-600 dark:text-slate-400">{meta}</span>
        </div>
        <p className="text-sm font-semibold truncate">{title}</p>
        {detail}
      </div>
    </div>
  );
}

/**
 * Illustrative "lost ↔ found" pairing shown beside the hero copy. Purely
 * presentational imagery is hidden from assistive technology; the readable
 * text stays available and a caption summarises the example.
 */
export function MatchPipelineVisual(): React.ReactElement {
  return (
    <figure className="relative glass-card rounded-3xl p-6 overflow-hidden border border-violet-500/25 shadow-2xl">
      <figcaption className="sr-only">
        Example of the AI match pipeline: a lost MacBook report is paired with a found submission
        and ownership is verified privately.
      </figcaption>
      <div
        aria-hidden="true"
        className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-pink-500/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-cyan-500/20 blur-2xl"
      />

      <div className="relative space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-violet-700 dark:text-violet-300 uppercase tracking-wider">
            Live AI Match Pipeline
          </span>
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5">
            93% AI-Assisted Fit
          </span>
        </div>

        <DemoReportRow
          tone="lost"
          kindLabel="Lost Report"
          meta="Library Fl 3"
          title={'Space Gray MacBook Pro 14"'}
          className={FLOAT_ANIMATION}
          detail={
            <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
              &ldquo;Orange fox sticker on corner&rdquo;
            </p>
          }
        />

        <div aria-hidden="true" className="flex items-center justify-center gap-3 py-1">
          <div className="h-8 flex-1 border-t-2 border-dashed border-violet-500/40 relative top-4" />
          <div className="relative">
            <span
              className={cn("absolute inset-0 rounded-full gradient-brand", PULSE_RING_ANIMATION)}
            />
            <div className="relative h-11 w-11 rounded-full gradient-brand flex items-center justify-center text-white shadow-lg">
              <Zap className="h-5 w-5" />
            </div>
          </div>
          <div className="h-8 flex-1 border-t-2 border-dashed border-cyan-500/40 relative top-4" />
        </div>

        <ul aria-label="Matching factors" className="flex flex-wrap justify-center gap-1.5 text-xs">
          {PIPELINE_CHIPS.map((chip) => (
            <li
              key={chip}
              className="rounded-full bg-slate-900/5 dark:bg-white/10 border border-slate-300 dark:border-white/15 px-2.5 py-0.5 text-slate-700 dark:text-slate-200"
            >
              {chip}
            </li>
          ))}
        </ul>

        <DemoReportRow
          tone="found"
          kindLabel="Found Submission"
          meta="4 hrs later"
          title="Apple MacBook Pro (Safe Custody)"
          detail={
            <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1 mt-0.5">
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Ownership
              verified via private prompt
            </p>
          }
        />
      </div>
    </figure>
  );
}
