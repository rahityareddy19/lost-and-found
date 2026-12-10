import type { ReactElement } from "react";
import { StatusBadge } from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";
import { outcomeLabel, type VerificationAttempt } from "@/components/verify/types";

/**
 * Verification attempt log, newest first. Each entry states its outcome and
 * score in text so meaning never depends on badge colour alone.
 */
export function AttemptHistory({ attempts }: { attempts: VerificationAttempt[] }): ReactElement {
  return (
    <section
      aria-labelledby="attempt-history-title"
      className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10"
    >
      <h2 id="attempt-history-title" className="text-sm font-bold">
        Verification Attempt Log
      </h2>
      <ol aria-label="Verification attempts, newest first" className="space-y-2">
        {attempts.map((a) => (
          <li
            key={a.id}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-3 text-xs space-y-1"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <span className="sr-only">Outcome: {outcomeLabel(a.outcome)}.</span>
                <span aria-hidden="true">
                  <StatusBadge status={a.outcome} />
                </span>
              </span>
              <span className="font-bold text-cyan-800 dark:text-cyan-300">
                Score: {a.score}% ·{" "}
                <time dateTime={a.createdAt}>{formatRelativeTime(a.createdAt)}</time>
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{a.aiEvaluation}</p>
            {a.reviewNotes && (
              <p className="text-amber-800 dark:text-amber-300">Staff Note: {a.reviewNotes}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
