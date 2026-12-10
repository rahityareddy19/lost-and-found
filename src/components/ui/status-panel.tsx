"use client";

import React, { useEffect, useId, useRef } from "react";
import { cn } from "@/lib/utils";
import { GlassCard } from "./card";

type StatusPanelTone = "danger" | "neutral";

const ICON_TONES: Record<StatusPanelTone, string> = {
  danger: "bg-rose-500/20 text-rose-700 dark:text-rose-300",
  neutral: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
};

export interface StatusPanelProps {
  /** Decorative icon; hidden from assistive technology. */
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  /** Action links/buttons rendered below the description. */
  actions?: React.ReactNode;
  /** Small print under the actions (e.g. an error reference). */
  footnote?: React.ReactNode;
  tone?: StatusPanelTone;
  /** Announce the panel immediately (use for unexpected errors). */
  alert?: boolean;
}

/**
 * Full-page status message (error, not found). Renders the page's `<h1>` and
 * moves focus to it on mount so screen-reader and keyboard users land on the
 * new context instead of a stale position.
 */
export function StatusPanel({
  icon,
  title,
  description,
  actions,
  footnote,
  tone = "neutral",
  alert = false,
}: StatusPanelProps): React.ReactElement {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <GlassCard
      as="section"
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-md space-y-4 p-8 text-center"
    >
      <div
        aria-hidden="true"
        className={cn(
          "mx-auto flex h-12 w-12 items-center justify-center rounded-2xl",
          ICON_TONES[tone]
        )}
      >
        {icon}
      </div>
      <div role={alert ? "alert" : undefined} className="space-y-2">
        <h1 id={titleId} ref={headingRef} tabIndex={-1} className="text-xl font-bold">
          {title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-3 pt-2">{actions}</div>}
      {footnote && <p className="text-xs text-slate-600 dark:text-slate-400">{footnote}</p>}
    </GlassCard>
  );
}
