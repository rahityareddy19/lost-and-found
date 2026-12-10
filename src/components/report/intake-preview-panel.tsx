"use client";

import React from "react";
import { Bot } from "lucide-react";
import { LiveRegion } from "@/components/ui";
import type { IntakePreviewStatus } from "@/hooks/report-intake-preview";
import type { IntakePreview } from "./report-types";

export interface IntakePreviewPanelProps {
  preview: IntakePreview | null;
  status: IntakePreviewStatus;
}

/** Live Intake Agent feedback on the description; updates are announced politely. */
export function IntakePreviewPanel({
  preview,
  status,
}: IntakePreviewPanelProps): React.ReactElement {
  return (
    <LiveRegion visuallyHidden={false}>
      {status === "error" && (
        <p className="text-xs text-amber-800 dark:text-amber-300">
          The live Intake Agent preview is unavailable right now. You can still continue.
        </p>
      )}
      {status === "loading" && !preview && (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Intake Agent is reviewing your description…
        </p>
      )}
      {preview && status !== "error" && (
        <div className="space-y-1 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-cyan-800 dark:text-cyan-300">
              <Bot aria-hidden="true" className="h-4 w-4" /> Intake Agent Preview
            </span>
            <span className="font-bold text-emerald-800 dark:text-emerald-300">
              {preview.completenessScore}% Complete
            </span>
          </div>
          <p className="text-slate-700 dark:text-slate-300">{preview.summary}</p>
          {preview.descriptionSuggestion && (
            <p className="text-amber-800 dark:text-amber-300">{preview.descriptionSuggestion}</p>
          )}
        </div>
      )}
    </LiveRegion>
  );
}
