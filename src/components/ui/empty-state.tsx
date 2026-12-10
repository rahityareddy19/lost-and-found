import type React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  /** Decorative icon; hidden from assistive technology. */
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  /** Heading level that fits the page outline. Defaults to 2. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Friendly placeholder shown when a list or view has no content. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
  className,
}: EmptyStateProps): React.ReactElement {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={cn(
        "glass-card flex flex-col items-center justify-center gap-3 rounded-3xl p-10 text-center",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
      >
        {icon}
      </div>
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
