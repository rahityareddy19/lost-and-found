import React from "react";
import { AlertCircle, Sliders, Sparkles } from "lucide-react";
import { SecondaryButton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { MATCH_SCOPES, type MatchScope } from "./match-constants";

/** "My Matches" / "All Campus" toggle buttons. */
function ScopeToggle({
  scope,
  onScopeChange,
}: {
  scope: MatchScope;
  onScopeChange: (scope: MatchScope) => void;
}): React.ReactElement {
  return (
    <div
      role="group"
      aria-label="Match scope"
      className="inline-flex rounded-xl border border-slate-300 dark:border-white/15 p-0.5 text-xs"
    >
      {MATCH_SCOPES.map((option) => {
        const active = scope === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onScopeChange(option.id)}
            aria-pressed={active}
            className={cn(
              "px-3 py-1.5 rounded-lg font-semibold cursor-pointer",
              active
                ? "bg-violet-600 text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Match Center title row. Scope and weight-tuning controls only render for
 * signed-in users because both call authenticated APIs; the campus-wide scope
 * toggle is staff-only (`showScopeToggle`).
 */
export function MatchCenterHeader({
  signedIn,
  scope,
  showScopeToggle = true,
  onScopeChange,
  weightsOpen,
  onToggleWeights,
  weightsPanelId,
}: {
  signedIn: boolean;
  scope: MatchScope;
  showScopeToggle?: boolean;
  onScopeChange: (scope: MatchScope) => void;
  weightsOpen: boolean;
  onToggleWeights: () => void;
  weightsPanelId: string;
}): React.ReactElement {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-700 dark:text-pink-300">
          <Sparkles aria-hidden="true" className="h-4 w-4" /> Explainable Weighted Matching Engine
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">AI Match Center</h1>
      </div>

      {signedIn && (
        <div className="flex flex-wrap items-center gap-2">
          {showScopeToggle && <ScopeToggle scope={scope} onScopeChange={onScopeChange} />}
          <SecondaryButton
            type="button"
            onClick={onToggleWeights}
            aria-expanded={weightsOpen}
            aria-controls={weightsPanelId}
            className="text-xs"
          >
            <Sliders aria-hidden="true" className="h-4 w-4" /> Tune Weights
          </SecondaryButton>
        </div>
      )}
    </div>
  );
}

/** Persistent reminder that AI scores are suggestions, not proof of ownership. */
export function MatchDisclaimer(): React.ReactElement {
  return (
    <aside
      aria-label="About AI match scores"
      className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs"
    >
      <AlertCircle
        aria-hidden="true"
        className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
      />
      <div className="space-y-0.5">
        <p className="font-semibold text-amber-800 dark:text-amber-300">
          AI-Assisted Suggestions Only — Not Proof of Ownership
        </p>
        <p className="text-slate-700 dark:text-slate-300">
          Confidence scores combine visual similarity, category, brand/color, description, time,
          location, and distinctive attributes. Every match requires private ownership verification
          or campus staff review before recovery.
        </p>
      </div>
    </aside>
  );
}
