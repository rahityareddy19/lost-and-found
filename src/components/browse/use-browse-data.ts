"use client";

import { useApiResource } from "@/components/items/use-api-resource";
import type { BrowseItemDto, BrowseResponse, CampusLocationDto, MetaResponse } from "@/types/api";
import {
  SEARCH_DEBOUNCE_MS,
  buildBrowseQuery,
  type BrowseFilters,
  type BrowseTab,
} from "./browse-constants";

const NO_ITEMS: BrowseItemDto[] = [];
const NO_LOCATIONS: CampusLocationDto[] = [];

export interface BrowseReportsState {
  items: BrowseItemDto[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Debounced, abortable search over public lost/found reports. */
export function useBrowseReports(tab: BrowseTab, filters: BrowseFilters): BrowseReportsState {
  const query = buildBrowseQuery(tab, filters);
  const { data, loading, error, reload } = useApiResource<BrowseResponse>(`/api/reports?${query}`, {
    debounceMs: SEARCH_DEBOUNCE_MS,
  });
  return { items: data?.items ?? NO_ITEMS, loading, error, reload };
}

/** Active campus locations used by the location and distance filters. */
export function useCampusLocations(): { locations: CampusLocationDto[]; error: string | null } {
  const { data, error } = useApiResource<MetaResponse>("/api/meta");
  return { locations: data?.locations ?? NO_LOCATIONS, error };
}
