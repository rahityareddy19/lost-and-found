"use client";

import React, { useId, useState } from "react";
import { GlassCard, GradientButton } from "@/components/ui";
import { DEFAULT_MATCH_WEIGHTS, type MatchWeights } from "@/lib/agents/types";
import { getErrorMessage } from "@/lib/api-client";
import { MATCH_FACTORS, WEIGHT_MAX, WEIGHT_MIN } from "./match-constants";

const DEFAULT_WEIGHTS_SUMMARY = MATCH_FACTORS.map((f) => DEFAULT_MATCH_WEIGHTS[f.key]).join("/");
const ZERO_WEIGHTS_ERROR = "Set at least one weight above 0% before recalculating.";

function totalWeight(weights: MatchWeights): number {
  return MATCH_FACTORS.reduce((sum, factor) => sum + weights[factor.key], 0);
}

function recalculatedMessage(count: number): string {
  return count === 1
    ? "Scores recalculated for 1 match in this view."
    : `Scores recalculated for ${count} matches in this view.`;
}

/**
 * Weighted-matching formula editor. Each factor is a labelled range input
 * whose value is announced as "N percent"; validation and server errors are
 * linked to every slider via `aria-describedby`, and the outcome of
 * recalculation is announced through a polite status region.
 */
export function WeightsPanel({
  id,
  open,
  onApply,
}: {
  id: string;
  open: boolean;
  onApply: (weights: MatchWeights) => Promise<number>;
}): React.ReactElement {
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  const [weights, setWeights] = useState<MatchWeights>(DEFAULT_MATCH_WEIGHTS);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState("");
  const [applying, setApplying] = useState(false);
  const total = totalWeight(weights);

  function updateWeight(key: keyof MatchWeights, value: number): void {
    setWeights((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (total === 0) {
      setError(ZERO_WEIGHTS_ERROR);
      setStatusText("");
      return;
    }
    setError(null);
    setApplying(true);
    setStatusText("Recalculating match scores…");
    try {
      const count = await onApply(weights);
      setStatusText(recalculatedMessage(count));
    } catch (err) {
      setStatusText("");
      setError(getErrorMessage(err, "Match scores could not be recalculated."));
    } finally {
      setApplying(false);
    }
  }

  const describedBy = error ? `${hintId} ${errorId}` : hintId;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      hidden={!open}
      className={open ? undefined : "hidden"}
    >
      <GlassCard className="p-5 border-violet-500/30">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={headingId} className="text-sm font-bold">
              Configure Weighted Matching Formula
            </h2>
            <button
              type="button"
              onClick={() => {
                setWeights(DEFAULT_MATCH_WEIGHTS);
                setError(null);
              }}
              className="min-h-6 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer"
            >
              Reset Defaults ({DEFAULT_WEIGHTS_SUMMARY})
            </button>
          </div>

          <p id={hintId} className="text-xs text-slate-600 dark:text-slate-400">
            Weights are relative: each factor counts in proportion to the total (currently {total}
            %).
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {MATCH_FACTORS.map((factor) => {
              const inputId = `${baseId}-${factor.key}`;
              const value = weights[factor.key];
              return (
                <div key={factor.key} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <label htmlFor={inputId}>{factor.label}</label>
                    <span aria-hidden="true" className="text-violet-700 dark:text-violet-300">
                      {value}%
                    </span>
                  </div>
                  <input
                    id={inputId}
                    type="range"
                    min={WEIGHT_MIN}
                    max={WEIGHT_MAX}
                    value={value}
                    aria-valuetext={`${value} percent`}
                    aria-describedby={describedBy}
                    aria-invalid={error === ZERO_WEIGHTS_ERROR || undefined}
                    onChange={(event) => updateWeight(factor.key, Number(event.target.value))}
                    className="w-full accent-pink-600 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          {error && (
            <p
              id={errorId}
              role="alert"
              className="text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
              {statusText}
            </p>
            <GradientButton type="submit" disabled={applying} className="text-xs">
              {applying ? "Recalculating…" : "Recalculate Match Scores"}
            </GradientButton>
          </div>
        </form>
      </GlassCard>
    </section>
  );
}
