"use client";

import React, { useId } from "react";
import { LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import { SecondaryButton } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  FILTERS_PANEL_ID,
  SORT_OPTIONS,
  VIEW_MODES,
  type SortOrder,
  type ViewMode,
} from "./browse-constants";

const VIEW_MODE_ICONS: Record<ViewMode, typeof LayoutGrid> = {
  grid: LayoutGrid,
  list: List,
};

/** Shared styling for text inputs on the browse page (focus uses the global ring). */
export const BROWSE_FIELD_CLASS =
  "rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] text-xs";

/** Shared styling for `<select>` elements (opaque so options stay legible). */
export const BROWSE_SELECT_CLASS =
  "rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] text-xs";

/**
 * Search box, filter-panel toggle, sort order and grid/list layout switch for
 * the browse marketplace.
 */
export function BrowseToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  filtersOpen,
  onToggleFilters,
  activeFilterCount,
  viewMode,
  onViewModeChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  sort: SortOrder;
  onSortChange: (value: SortOrder) => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}): React.ReactElement {
  const searchId = useId();
  const sortId = useId();

  return (
    <div className="flex flex-col md:flex-row gap-3">
      <form
        role="search"
        aria-label="Search lost and found reports"
        className="relative flex-1"
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor={searchId} className="sr-only">
          Search reports
        </label>
        <Search
          aria-hidden="true"
          className="h-4 w-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-3"
        />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search by item title, brand, color, sticker, or report code..."
          className={cn(BROWSE_FIELD_CLASS, "w-full pl-10 pr-4 py-2.5 text-sm")}
        />
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <SecondaryButton
          type="button"
          onClick={onToggleFilters}
          aria-expanded={filtersOpen}
          aria-controls={FILTERS_PANEL_ID}
          className="text-xs"
        >
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-violet-600 px-1.5 text-xs font-bold text-white">
              {activeFilterCount}
              <span className="sr-only"> active</span>
            </span>
          )}
        </SecondaryButton>

        <label htmlFor={sortId} className="sr-only">
          Sort reports
        </label>
        <select
          id={sortId}
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SortOrder)}
          className={cn(BROWSE_SELECT_CLASS, "px-3 py-2.5 font-semibold")}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              Sort: {option.label}
            </option>
          ))}
        </select>

        <div
          role="group"
          aria-label="Results layout"
          className="inline-flex rounded-xl border border-slate-300 dark:border-white/15 p-0.5"
        >
          {VIEW_MODES.map((mode) => {
            const Icon = VIEW_MODE_ICONS[mode.id];
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onViewModeChange(mode.id)}
                aria-label={mode.label}
                aria-pressed={active}
                className={cn(
                  "p-2 rounded-lg cursor-pointer",
                  active
                    ? "bg-violet-600 text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                )}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
