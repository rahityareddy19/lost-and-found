import React from "react";
import { SecondaryButton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { mutedTextClassName } from "./admin-styles";

interface TablePaginationProps {
  /** Accessible name of the navigation landmark, e.g. "Reports pagination". */
  label: string;
  page: number;
  totalPages: number;
  totalItems: number;
  /** Plural noun for the item count, e.g. "reports". */
  itemNoun: string;
  onPageChange: (page: number) => void;
}

/** Previous/next pager inside a labelled nav, with a polite page-status message. */
export function TablePagination({
  label,
  page,
  totalPages,
  totalItems,
  itemNoun,
  onPageChange,
}: TablePaginationProps): React.ReactElement {
  return (
    <nav
      aria-label={label}
      className={cn("flex items-center justify-between pt-2 text-xs", mutedTextClassName)}
    >
      <p role="status" aria-live="polite">
        Page {page} of {totalPages} ({totalItems} {itemNoun})
      </p>
      <div className="flex gap-2">
        <SecondaryButton
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-8 px-3 py-1 text-xs"
        >
          Previous<span className="sr-only"> page</span>
        </SecondaryButton>
        <SecondaryButton
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-8 px-3 py-1 text-xs"
        >
          Next<span className="sr-only"> page</span>
        </SecondaryButton>
      </div>
    </nav>
  );
}
