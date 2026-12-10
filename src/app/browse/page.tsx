"use client";

import React, { useCallback, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ButtonLink, GlassCard } from "@/components/ui";
import { BrowseFiltersPanel } from "@/components/browse/browse-filters-panel";
import { BrowseResults } from "@/components/browse/browse-results";
import { BrowseToolbar } from "@/components/browse/browse-toolbar";
import { BrowseTypeTabs } from "@/components/browse/browse-type-tabs";
import { useBrowseReports, useCampusLocations } from "@/components/browse/use-browse-data";
import {
  EMPTY_FILTERS,
  countActiveFilters,
  type BrowseFilters,
  type BrowseTab,
  type ViewMode,
} from "@/components/browse/browse-constants";

/** Public marketplace of open and resolved lost/found reports. */
export default function BrowsePage(): React.ReactElement {
  const [tab, setTab] = useState<BrowseTab>("all");
  const [filters, setFilters] = useState<BrowseFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const { items, loading, error, reload } = useBrowseReports(tab, filters);
  const { locations, error: locationsError } = useCampusLocations();

  const updateFilters = useCallback((patch: Partial<BrowseFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);
  const resetFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Campus Lost &amp; Found Marketplace</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Search active reports with privacy-safe locations and AI-assisted match confidence
              indicators.
            </p>
          </div>
          <div className="flex gap-2">
            <ButtonLink href="/report/lost" variant="primary" className="text-xs px-3.5 py-2">
              Report Lost
            </ButtonLink>
            <ButtonLink variant="secondary" href="/report/found" className="text-xs px-3.5 py-2">
              Report Found
            </ButtonLink>
          </div>
        </div>

        <GlassCard className="p-4 space-y-4">
          <BrowseToolbar
            query={filters.q}
            onQueryChange={(q) => updateFilters({ q })}
            sort={filters.sort}
            onSortChange={(sort) => updateFilters({ sort })}
            filtersOpen={filtersOpen}
            onToggleFilters={() => setFiltersOpen((open) => !open)}
            activeFilterCount={countActiveFilters(filters)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
          <BrowseTypeTabs value={tab} onChange={setTab} />
          <BrowseFiltersPanel
            open={filtersOpen}
            filters={filters}
            onChange={updateFilters}
            onReset={resetFilters}
            locations={locations}
            locationsError={locationsError}
          />
        </GlassCard>

        <BrowseResults
          items={items}
          loading={loading}
          error={error}
          viewMode={viewMode}
          onRetry={reload}
          onClearFilters={resetFilters}
        />
      </div>
    </AppShell>
  );
}
