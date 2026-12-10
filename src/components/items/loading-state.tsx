import React from "react";
import { LoadingRegion, SkeletonCard } from "@/components/ui";

/**
 * `count` skeleton cards announced once as `label` through the shared
 * `LoadingRegion`; the placeholders themselves are hidden from assistive tech.
 */
export function SkeletonList({
  label,
  count,
  className,
}: {
  /** Screen-reader text, e.g. "Loading reports…". */
  label: string;
  count: number;
  /** Layout classes for the skeleton wrapper (grid, stack…). */
  className?: string;
}): React.ReactElement {
  return (
    <LoadingRegion label={label}>
      <div aria-hidden="true" className={className}>
        {Array.from({ length: count }, (_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    </LoadingRegion>
  );
}
