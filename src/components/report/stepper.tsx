"use client";

import React from "react";
import { Check } from "lucide-react";
import { LiveRegion, focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";

type StepState = "complete" | "current" | "upcoming";

const STEP_BASE_CLASS =
  "flex h-full w-full flex-col rounded-xl border px-3 py-2 text-left text-xs font-semibold motion-safe:transition";

const STEP_STATE_CLASS: Record<StepState, string> = {
  complete: cn(
    "cursor-pointer border-emerald-600/40 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-300",
    focusRingClassName
  ),
  current: "gradient-brand border-transparent text-white shadow",
  upcoming:
    "cursor-not-allowed border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-400",
};

function stepState(index: number, current: number): StepState {
  if (index < current) return "complete";
  return index === current ? "current" : "upcoming";
}

function StepContent({
  index,
  label,
  state,
}: {
  index: number;
  label: string;
  state: StepState;
}): React.ReactElement {
  return (
    <>
      <span className="flex items-center gap-1 text-xs font-medium opacity-90">
        Step {index + 1}
        {state === "complete" && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
      </span>
      <span className="block truncate">{label}</span>
      {state === "complete" && <span className="sr-only"> (completed)</span>}
    </>
  );
}

export interface StepperProps {
  steps: readonly string[];
  current: number;
  /** Called when a completed step is chosen to revisit it. */
  onStepSelect: (index: number) => void;
}

/**
 * Wizard progress as an ordered list. Completed steps are buttons for going
 * back, the current step carries `aria-current="step"` and upcoming steps are
 * disabled. A polite live region announces "Step N of M: Title" on change.
 */
export function Stepper({ steps, current, onStepSelect }: StepperProps): React.ReactElement {
  return (
    <>
      <ol aria-label="Report progress" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((label, index) => {
          const state = stepState(index, current);
          return (
            <li key={label}>
              {state === "current" ? (
                <span aria-current="step" className={cn(STEP_BASE_CLASS, STEP_STATE_CLASS.current)}>
                  <StepContent index={index} label={label} state={state} />
                </span>
              ) : (
                <button
                  type="button"
                  disabled={state === "upcoming"}
                  onClick={() => onStepSelect(index)}
                  className={cn(STEP_BASE_CLASS, STEP_STATE_CLASS[state])}
                >
                  <StepContent index={index} label={label} state={state} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <LiveRegion>
        Step {current + 1} of {steps.length}: {steps[current]}
      </LiveRegion>
    </>
  );
}
