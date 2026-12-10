import React from "react";
import { Filter } from "lucide-react";
import { EmptyState, SecondaryButton } from "@/components/ui";
import { ErrorNotice } from "@/components/items/error-notice";
import { SkeletonList } from "@/components/items/loading-state";
import type { BrowseItemDto } from "@/types/api";
import type { ViewMode } from "./browse-constants";
import { BrowseGridCard, BrowseListRow } from "./browse-item-card";

const GRID_CLASS = "grid sm:grid-cols-2 lg:grid-cols-3 gap-5";
const SKELETON_COUNT = 3;

function resultCountText(loading: boolean, error: string | null, count: number): string {
  if (loading || error) return "";
  return count === 1 ? "1 report found" : `${count} reports found`;
}

/**
 * Results region of the browse page: a polite live count, loading skeletons,
 * error/empty states and the item grid or list.
 */
export function BrowseResults({
  items,
  loading,
  error,
  viewMode,
  onRetry,
  onClearFilters,
}: {
  items: BrowseItemDto[];
  loading: boolean;
  error: string | null;
  viewMode: ViewMode;
  onRetry: () => void;
  onClearFilters: () => void;
}): React.ReactElement {
  let content: React.ReactNode;
  if (loading) {
    content = (
      <SkeletonList label="Loading reports…" count={SKELETON_COUNT} className={GRID_CLASS} />
    );
  } else if (error) {
    content = <ErrorNotice title="Reports could not be loaded" message={error} onRetry={onRetry} />;
  } else if (items.length === 0) {
    content = (
      <EmptyState
        headingLevel={3}
        icon={<Filter aria-hidden="true" className="h-7 w-7" />}
        title="No matching reports found"
        description="Try clearing a filter or searching with broader keywords."
        action={
          <SecondaryButton type="button" onClick={onClearFilters}>
            Clear All Filters
          </SecondaryButton>
        }
      />
    );
  } else if (viewMode === "grid") {
    content = (
      <ul role="list" className={GRID_CLASS}>
        {items.map((item) => (
          <li key={item.id}>
            <BrowseGridCard item={item} />
          </li>
        ))}
      </ul>
    );
  } else {
    content = (
      <ul role="list" className="space-y-3">
        {items.map((item) => (
          <li key={item.id}>
            <BrowseListRow item={item} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="browse-results-heading" aria-busy={loading} className="space-y-3">
      <h2 id="browse-results-heading" className="sr-only">
        Results
      </h2>
      <p role="status" className="text-xs font-medium text-slate-600 dark:text-slate-400 min-h-4">
        {resultCountText(loading, error, items.length)}
      </p>
      {content}
    </section>
  );
}
