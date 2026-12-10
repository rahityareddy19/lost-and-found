"use client";

import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import { NOTIFICATION_FILTERS, type NotificationFilter } from "@/components/notifications/types";

interface NotificationFiltersProps {
  type: NotificationFilter;
  onTypeChange: (type: NotificationFilter) => void;
  unreadOnly: boolean;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
}

/** Type toggle buttons (`aria-pressed`) plus the "Unread only" checkbox. */
export function NotificationFilters({
  type,
  onTypeChange,
  unreadOnly,
  onUnreadOnlyChange,
}: NotificationFiltersProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="group"
        aria-label="Filter notifications by type"
        className="flex flex-wrap gap-1.5"
      >
        {NOTIFICATION_FILTERS.map((filter) => {
          const selected = type === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onTypeChange(filter.value)}
              className={cn(
                "min-h-6 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
                selected
                  ? "gradient-brand text-white"
                  : "bg-slate-200/70 text-slate-800 hover:bg-slate-300/70 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/10"
              )}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      <label className="inline-flex min-h-6 items-center gap-2 text-xs cursor-pointer">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(e) => onUnreadOnlyChange(e.target.checked)}
          className="h-4 w-4 accent-pink-600"
        />
        Unread only
      </label>
    </div>
  );
}
