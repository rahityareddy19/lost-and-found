"use client";

import React, { useId } from "react";
import { SecondaryButton } from "@/components/ui";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { CampusLocationDto } from "@/types/api";
import {
  CONFIDENCE_OPTIONS,
  DISTANCE_OPTIONS,
  FILTERS_PANEL_ID,
  type BrowseFilters,
} from "./browse-constants";
import { BROWSE_FIELD_CLASS, BROWSE_SELECT_CLASS } from "./browse-toolbar";

/** Label + control + optional hint, wired together with `htmlFor`/`aria-describedby`. */
function FilterField({
  id,
  label,
  hint,
  hintId,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  hintId?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="text-xs text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Collapsible advanced-filter panel. Stays mounted (hidden when collapsed) so
 * the Filters toggle's `aria-controls` always references a real element.
 */
export function BrowseFiltersPanel({
  open,
  filters,
  onChange,
  onReset,
  locations,
  locationsError,
}: {
  open: boolean;
  filters: BrowseFilters;
  onChange: (patch: Partial<BrowseFilters>) => void;
  onReset: () => void;
  locations: CampusLocationDto[];
  locationsError: string | null;
}): React.ReactElement {
  const baseId = useId();
  const fieldId = (name: keyof BrowseFilters): string => `${baseId}-${name}`;
  const distanceHintId = `${baseId}-distance-hint`;
  const locationHintId = `${baseId}-location-hint`;
  const distanceEnabled = filters.locationId !== "";

  return (
    <div
      id={FILTERS_PANEL_ID}
      role="group"
      aria-label="Filters"
      hidden={!open}
      className={cn(
        "grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-white/10",
        !open && "hidden"
      )}
    >
      <FilterField id={fieldId("category")} label="Category">
        <select
          id={fieldId("category")}
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
          className={cn(BROWSE_SELECT_CLASS, "px-3 py-2")}
        >
          <option value="">All categories</option>
          {ITEM_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </FilterField>

      <FilterField
        id={fieldId("locationId")}
        label="Campus location"
        hint={locationsError ? `Locations unavailable: ${locationsError}` : undefined}
        hintId={locationHintId}
      >
        <select
          id={fieldId("locationId")}
          value={filters.locationId}
          onChange={(event) => onChange({ locationId: event.target.value })}
          aria-describedby={locationsError ? locationHintId : undefined}
          className={cn(BROWSE_SELECT_CLASS, "px-3 py-2")}
        >
          <option value="">All campus locations</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </FilterField>

      <FilterField id={fieldId("color")} label="Color">
        <input
          id={fieldId("color")}
          type="text"
          value={filters.color}
          onChange={(event) => onChange({ color: event.target.value })}
          placeholder="e.g. Black, Brown"
          autoComplete="off"
          className={cn(BROWSE_FIELD_CLASS, "px-3 py-2")}
        />
      </FilterField>

      <FilterField id={fieldId("brand")} label="Brand">
        <input
          id={fieldId("brand")}
          type="text"
          value={filters.brand}
          onChange={(event) => onChange({ brand: event.target.value })}
          placeholder="e.g. Apple, Sony"
          autoComplete="off"
          className={cn(BROWSE_FIELD_CLASS, "px-3 py-2")}
        />
      </FilterField>

      <FilterField id={fieldId("dateFrom")} label="Date from">
        <input
          id={fieldId("dateFrom")}
          type="date"
          value={filters.dateFrom}
          max={filters.dateTo || undefined}
          onChange={(event) => onChange({ dateFrom: event.target.value })}
          className={cn(BROWSE_FIELD_CLASS, "px-2.5 py-1.5")}
        />
      </FilterField>

      <FilterField id={fieldId("dateTo")} label="Date to">
        <input
          id={fieldId("dateTo")}
          type="date"
          value={filters.dateTo}
          min={filters.dateFrom || undefined}
          onChange={(event) => onChange({ dateTo: event.target.value })}
          className={cn(BROWSE_FIELD_CLASS, "px-2.5 py-1.5")}
        />
      </FilterField>

      <FilterField
        id={fieldId("maxDistance")}
        label="Maximum distance"
        hint={distanceEnabled ? undefined : "Choose a campus location to filter by distance."}
        hintId={distanceHintId}
      >
        <select
          id={fieldId("maxDistance")}
          value={filters.maxDistance}
          disabled={!distanceEnabled}
          aria-describedby={distanceEnabled ? undefined : distanceHintId}
          onChange={(event) => onChange({ maxDistance: event.target.value })}
          className={cn(BROWSE_SELECT_CLASS, "px-3 py-2 disabled:opacity-60")}
        >
          <option value="">Any campus distance</option>
          {DISTANCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label} of selected location
            </option>
          ))}
        </select>
      </FilterField>

      <FilterField id={fieldId("minConfidence")} label="Minimum AI confidence">
        <div className="flex gap-2">
          <select
            id={fieldId("minConfidence")}
            value={filters.minConfidence}
            onChange={(event) => onChange({ minConfidence: event.target.value })}
            className={cn(BROWSE_SELECT_CLASS, "flex-1 min-w-0 px-3 py-2")}
          >
            <option value="">Any AI confidence</option>
            {CONFIDENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <SecondaryButton type="button" onClick={onReset} className="text-xs px-3 py-1.5">
            Reset filters
          </SecondaryButton>
        </div>
      </FilterField>
    </div>
  );
}
