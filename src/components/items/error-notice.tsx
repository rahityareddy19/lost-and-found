import React from "react";
import { AlertTriangle } from "lucide-react";
import { SecondaryButton } from "@/components/ui";

/**
 * Inline, assertively-announced error with an optional retry action. Used when
 * a page's primary data fails to load so failures are never silent.
 */
export function ErrorNotice({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}): React.ReactElement {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 flex flex-col sm:flex-row sm:items-start gap-3 text-sm"
    >
      <AlertTriangle
        aria-hidden="true"
        className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300"
      />
      <div className="flex-1 space-y-1">
        <p className="font-semibold text-rose-800 dark:text-rose-200">{title}</p>
        <p className="text-slate-700 dark:text-slate-300">{message}</p>
      </div>
      {onRetry && (
        <SecondaryButton type="button" onClick={onRetry} className="text-xs px-3 py-1.5">
          Try again
        </SecondaryButton>
      )}
    </div>
  );
}
