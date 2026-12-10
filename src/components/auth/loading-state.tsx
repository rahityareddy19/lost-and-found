import type { ReactElement } from "react";
import { SkeletonCard } from "@/components/ui";

interface LoadingStateProps {
  /** Announced to assistive technology while the skeletons are shown. */
  label: string;
  /** Number of skeleton cards to render. */
  cards?: number;
}

/** Skeleton placeholder that also tells screen-reader users what is loading. */
export function LoadingState({ label, cards = 1 }: LoadingStateProps): ReactElement {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}</span>
      {Array.from({ length: cards }, (_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  );
}
