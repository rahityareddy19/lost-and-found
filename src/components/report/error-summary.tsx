"use client";

import React, { useId } from "react";
import { AlertTriangle } from "lucide-react";
import { focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";
import { fieldControlId, useReportFormContext } from "./report-form-context";
import type { ValidationAttempt } from "./report-types";

/** Moves focus to the linked control instead of only scrolling to it. */
function focusControl(event: React.MouseEvent<HTMLAnchorElement>, controlId: string): void {
  const control = document.getElementById(controlId);
  if (!control) return;
  event.preventDefault();
  control.focus();
}

export interface ErrorSummaryProps {
  attempt: ValidationAttempt | null;
  ref?: React.Ref<HTMLDivElement>;
}

/**
 * Lists every problem from the last failed attempt (`role="alert"`), each one
 * linking to its field. It is a snapshot, so it does not re-announce while the
 * user types; per-field messages clear live instead.
 */
export function ErrorSummary({ attempt, ref }: ErrorSummaryProps): React.ReactElement | null {
  const headingId = useId();
  const { idPrefix } = useReportFormContext();
  if (!attempt) return null;

  const problems = Object.entries(attempt.errors).filter((entry): entry is [string, string] =>
    Boolean(entry[1])
  );
  if (problems.length === 0 && !attempt.formError) return null;

  const heading =
    problems.length > 0
      ? `Please fix ${problems.length} ${problems.length === 1 ? "problem" : "problems"} to continue`
      : "Your report was not submitted";

  return (
    <div
      ref={ref}
      role="alert"
      aria-labelledby={headingId}
      tabIndex={-1}
      className="rounded-xl border border-rose-600/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/40 dark:text-rose-200"
    >
      <p id={headingId} className="flex items-center gap-2 font-semibold">
        <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
        {heading}
      </p>
      {attempt.formError && <p className="mt-1">{attempt.formError}</p>}
      {problems.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-6">
          {problems.map(([field, message]) => {
            const controlId = fieldControlId(idPrefix, field);
            return (
              <li key={field}>
                <a
                  href={`#${controlId}`}
                  onClick={(event) => focusControl(event, controlId)}
                  className={cn(
                    "rounded underline underline-offset-2 hover:no-underline",
                    focusRingClassName
                  )}
                >
                  {message}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
