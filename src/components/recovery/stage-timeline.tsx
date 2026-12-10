import type { ReactElement } from "react";
import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import { RECOVERY_STAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { RECOVERY_STAGE_LABELS, stageIndex } from "@/components/recovery/types";

type StepState = "complete" | "current" | "upcoming";

const STEP_TEXT: Record<StepState, string> = {
  complete: "Completed",
  current: "Current stage",
  upcoming: "Upcoming",
};

const STEP_ICON = {
  complete: CheckCircle2,
  current: CircleDot,
  upcoming: Circle,
} as const;

const STEP_CLASSES: Record<StepState, string> = {
  complete: "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  current:
    "border-emerald-500/70 bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/50",
  upcoming:
    "border-slate-300 bg-white/40 text-slate-700 dark:border-white/15 dark:bg-white/[0.02] dark:text-slate-400",
};

/**
 * Six-stage recovery progress as an ordered list. The current stage carries
 * `aria-current="step"` and every stage states its status in text and icon,
 * not only colour.
 */
export function StageTimeline({ stage }: { stage: string }): ReactElement {
  const current = stageIndex(stage);
  return (
    <ol
      aria-label="Recovery progress"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
    >
      {RECOVERY_STAGES.map((id, idx) => {
        const state: StepState =
          idx < current ? "complete" : idx === current ? "current" : "upcoming";
        const Icon = STEP_ICON[state];
        return (
          <li
            key={id}
            aria-current={state === "current" ? "step" : undefined}
            className={cn("rounded-xl border p-2.5 text-xs", STEP_CLASSES[state])}
          >
            <span className="flex items-center gap-1 text-xs font-bold">
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Stage {idx + 1}
            </span>
            <span className="font-semibold">{RECOVERY_STAGE_LABELS[id]}</span>
            <span className="sr-only">: {STEP_TEXT[state]}</span>
          </li>
        );
      })}
    </ol>
  );
}
