/** Filter vocabulary and query building for the browse marketplace. */

export const BROWSE_TABS = [
  { id: "all", label: "All Items" },
  { id: "lost", label: "Lost Items" },
  { id: "found", label: "Found Items" },
  { id: "resolved", label: "Resolved Items" },
] as const;
export type BrowseTab = (typeof BROWSE_TABS)[number]["id"];

export const SORT_OPTIONS = [
  { value: "recent", label: "Most Recent" },
  { value: "closest", label: "Closest Location" },
  { value: "confidence", label: "Highest Match Confidence" },
] as const;
export type SortOrder = (typeof SORT_OPTIONS)[number]["value"];

export const DISTANCE_OPTIONS = [
  { value: "200", label: "Within 200m" },
  { value: "500", label: "Within 500m" },
  { value: "1000", label: "Within 1km" },
] as const;

/** Mirrors the matching engine's POSSIBLE/STRONG thresholds (rounded for UX). */
export const CONFIDENCE_OPTIONS = [
  { value: "50", label: "50%+ Match Confidence" },
  { value: "72", label: "72%+ Strong Match" },
] as const;

export const VIEW_MODES = [
  { id: "grid", label: "Grid view" },
  { id: "list", label: "List view" },
] as const;
export type ViewMode = (typeof VIEW_MODES)[number]["id"];

/** Typing pause before the search request is sent. */
export const SEARCH_DEBOUNCE_MS = 180;

export const FILTERS_PANEL_ID = "browse-filters-panel";

export interface BrowseFilters {
  q: string;
  category: string;
  locationId: string;
  color: string;
  brand: string;
  dateFrom: string;
  dateTo: string;
  maxDistance: string;
  minConfidence: string;
  sort: SortOrder;
}

export const EMPTY_FILTERS: BrowseFilters = {
  q: "",
  category: "",
  locationId: "",
  color: "",
  brand: "",
  dateFrom: "",
  dateTo: "",
  maxDistance: "",
  minConfidence: "",
  sort: "recent",
};

/** Filters that live in the collapsible panel (search and sort are always visible). */
const PANEL_FILTER_KEYS = [
  "category",
  "locationId",
  "color",
  "brand",
  "dateFrom",
  "dateTo",
  "maxDistance",
  "minConfidence",
] as const satisfies ReadonlyArray<keyof BrowseFilters>;

/** Number of panel filters currently narrowing the results. */
export function countActiveFilters(filters: BrowseFilters): number {
  return PANEL_FILTER_KEYS.filter((key) => filters[key] !== "").length;
}

/** Serialises the tab and non-empty filters into a `/api/reports` query string. */
export function buildBrowseQuery(tab: BrowseTab, filters: BrowseFilters): string {
  const params = new URLSearchParams({ tab });
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = value.trim();
    if (trimmed) params.set(key, trimmed);
  }
  return params.toString();
}
