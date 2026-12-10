"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { BROWSE_TABS, type BrowseTab } from "./browse-constants";

/**
 * Report-type switch (All / Lost / Found / Resolved). Implemented as a group
 * of toggle buttons with `aria-pressed` because selecting one re-filters the
 * same results region rather than revealing separate tab panels.
 */
export function BrowseTypeTabs({
  value,
  onChange,
}: {
  value: BrowseTab;
  onChange: (tab: BrowseTab) => void;
}): React.ReactElement {
  return (
    <div role="group" aria-label="Report type" className="flex flex-wrap gap-2">
      {BROWSE_TABS.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-pressed={active}
            className={cn(
              "rounded-xl px-4 py-1.5 text-xs font-semibold transition cursor-pointer",
              active
                ? "gradient-brand text-white shadow"
                : "bg-slate-200/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-white/15"
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
