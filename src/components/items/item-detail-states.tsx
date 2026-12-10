import React from "react";
import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { ButtonLink, LoadingRegion, SkeletonCard, StatusPanel } from "@/components/ui";

/** Descriptive link back to the marketplace, shown above every item state. */
export function BackToBrowseLink(): React.ReactElement {
  return (
    <Link
      href="/browse"
      className="inline-flex min-h-6 items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
    >
      <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> Back to Browse Marketplace
    </Link>
  );
}

/** Skeleton layout announced as "Loading item details…". */
export function ItemDetailSkeleton(): React.ReactElement {
  return (
    <LoadingRegion label="Loading item details…">
      <div aria-hidden="true" className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <SkeletonCard />
        </div>
        <div className="lg:col-span-5">
          <SkeletonCard />
        </div>
      </div>
    </LoadingRegion>
  );
}

/** 404 state: the shared status panel renders (and focuses) the page `h1`. */
export function ItemNotFound(): React.ReactElement {
  return (
    <StatusPanel
      icon={<SearchX className="h-6 w-6" />}
      title="Report not found"
      description="This item report may have been archived or removed."
      actions={
        <ButtonLink variant="secondary" href="/browse">
          Back to Marketplace
        </ButtonLink>
      }
    />
  );
}
