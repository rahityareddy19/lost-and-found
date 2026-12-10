import type React from "react";
import { cn } from "@/lib/utils";

const BLOCK = "rounded bg-slate-200 dark:bg-white/10";

export interface SkeletonCardProps {
  /**
   * When set, the skeleton also announces this text (role="status"). Leave
   * unset when several skeletons sit inside one `<LoadingRegion>`.
   */
  label?: string;
  className?: string;
}

/** Decorative loading placeholder shaped like an item card. */
export function SkeletonCard({ label, className }: SkeletonCardProps): React.ReactElement {
  const placeholder = (
    <div
      aria-hidden="true"
      className={cn("glass-card space-y-3 rounded-2xl p-5 motion-safe:animate-pulse", className)}
    >
      <div className={cn(BLOCK, "h-36 rounded-xl")} />
      <div className={cn(BLOCK, "h-4 w-2/3")} />
      <div className={cn(BLOCK, "h-3 w-1/2")} />
      <div className="flex gap-2 pt-1">
        <div className={cn(BLOCK, "h-6 w-16 rounded-full")} />
        <div className={cn(BLOCK, "h-6 w-20 rounded-full")} />
      </div>
    </div>
  );

  if (!label) return placeholder;

  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {placeholder}
    </div>
  );
}
