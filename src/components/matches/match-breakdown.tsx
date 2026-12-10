import React, { useId } from "react";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import type { MatchDto } from "@/types/api";
import { MATCH_FACTORS } from "./match-constants";

const SCORE_MIN = 0;
const SCORE_MAX = 100;

/** Single factor score exposed to assistive technology as a `meter`. */
function ScoreMeter({ label, value }: { label: string; value: number }): React.ReactElement {
  const labelId = useId();
  const width = Math.max(SCORE_MIN, Math.min(SCORE_MAX, value));

  return (
    <li className="space-y-1">
      <div className="flex justify-between gap-2">
        <span id={labelId} className="text-slate-600 dark:text-slate-400">
          {label}
        </span>
        {/* The meter below announces this value, so hide the duplicate text. */}
        <span aria-hidden="true" className="font-bold text-cyan-700 dark:text-cyan-300">
          {value}%
        </span>
      </div>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuenow={value}
        aria-valuemin={SCORE_MIN}
        aria-valuemax={SCORE_MAX}
        aria-valuetext={`${value} percent`}
        className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"
      >
        <div className="h-full gradient-brand rounded-full" style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

/**
 * Expandable seven-factor explanation for a match. Always rendered (hidden
 * when collapsed) so the toggle's `aria-controls` target exists.
 */
export function MatchBreakdown({
  id,
  match,
  open,
}: {
  id: string;
  match: MatchDto;
  open: boolean;
}): React.ReactElement {
  const weights = match.weights ?? DEFAULT_MATCH_WEIGHTS;

  return (
    <div
      id={id}
      hidden={!open}
      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-950/50 p-4 space-y-3"
    >
      <p className="text-xs text-slate-700 dark:text-slate-300">{match.explanationSummary}</p>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {MATCH_FACTORS.map((factor) => (
          <ScoreMeter
            key={factor.key}
            label={`${factor.shortLabel} (${weights[factor.key]}%)`}
            value={match[factor.scoreKey]}
          />
        ))}
      </ul>
    </div>
  );
}
