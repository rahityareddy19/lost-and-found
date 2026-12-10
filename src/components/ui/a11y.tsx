import type React from "react";
import { cn } from "@/lib/utils";

/** Content announced to assistive technology but hidden visually. */
export function VisuallyHidden({ children }: { children: React.ReactNode }): React.ReactElement {
  return <span className="sr-only">{children}</span>;
}

export interface LiveRegionProps {
  children?: React.ReactNode;
  /** "polite" renders role="status"; "assertive" renders role="alert". */
  politeness?: "polite" | "assertive";
  /** Hide the region visually (still announced). Defaults to true. */
  visuallyHidden?: boolean;
  className?: string;
}

/**
 * A live region for dynamic status messages (WCAG 4.1.3). Render it
 * unconditionally and change its children; regions inserted together with
 * their content are not reliably announced.
 */
export function LiveRegion({
  children,
  politeness = "polite",
  visuallyHidden = true,
  className,
}: LiveRegionProps): React.ReactElement {
  return (
    <div
      role={politeness === "assertive" ? "alert" : "status"}
      aria-live={politeness}
      aria-atomic="true"
      className={cn(visuallyHidden && "sr-only", className)}
    >
      {children}
    </div>
  );
}

export interface LoadingRegionProps {
  /** Announced to screen readers while loading. */
  label?: string;
  /** Visual placeholder, e.g. several `<SkeletonCard />`s. */
  children?: React.ReactNode;
  className?: string;
}

/** Wraps skeleton placeholders with a single polite "loading" announcement. */
export function LoadingRegion({
  label = "Loading…",
  children,
  className,
}: LoadingRegionProps): React.ReactElement {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
