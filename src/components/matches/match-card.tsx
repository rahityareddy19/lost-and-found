"use client";

import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { GlassCard, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { MatchAction, MatchDto } from "@/types/api";
import { MatchActions } from "./match-actions";
import { MatchBreakdown } from "./match-breakdown";
import { CONFIDENCE_TEXT, SCORE_PILL_CLASS } from "./match-constants";
import { MatchReportSummary } from "./match-report-summary";

/**
 * One potential match: score summary, side-by-side lost/found comparison,
 * explanation chips, an expandable factor breakdown and workflow actions.
 */
export function MatchCard({
  match,
  canManage,
  pending,
  onAction,
  onRequestReject,
}: {
  match: MatchDto;
  canManage: boolean;
  pending: boolean;
  onAction: (match: MatchDto, action: MatchAction) => void;
  onRequestReject: (match: MatchDto) => void;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const breakdownId = useId();

  return (
    <GlassCard className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn(SCORE_PILL_CLASS, "px-3 py-1")}>
            {match.overallScore}% AI-Assisted Confidence
          </span>
          <StatusBadge status={CONFIDENCE_TEXT[match.confidenceLabel] ?? match.confidenceLabel} />
          <StatusBadge status={match.status} />
        </div>
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls={breakdownId}
          className="inline-flex min-h-6 items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer"
        >
          Why this match?
          <span className="sr-only">
            {" "}
            {match.lostReport.title} and {match.foundReport.title}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("h-4 w-4 motion-safe:transition-transform", expanded && "rotate-180")}
          />
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <MatchReportSummary report={match.lostReport} kind="LOST" />
        <MatchReportSummary report={match.foundReport} kind="FOUND" />
      </div>

      {match.reasons.length > 0 && (
        <ul aria-label="Match reasons" className="flex flex-wrap gap-2">
          {match.reasons.map((reason) => (
            <li
              key={reason}
              className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 dark:text-violet-300"
            >
              {reason}
            </li>
          ))}
        </ul>
      )}

      <MatchBreakdown id={breakdownId} match={match} open={expanded} />

      <MatchActions
        match={match}
        canManage={canManage}
        pending={pending}
        onAction={onAction}
        onRequestReject={onRequestReject}
      />
    </GlassCard>
  );
}
