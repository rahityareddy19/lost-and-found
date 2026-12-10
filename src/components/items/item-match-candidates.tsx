import React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { ButtonLink, GlassCard, StatusBadge } from "@/components/ui";
import { SCORE_PILL_CLASS } from "@/components/matches/match-constants";
import type { ReportMatchSummaryDto } from "@/types/api";

/** AI-ranked counterpart reports for the current item, with a verify CTA each. */
export function ItemMatchCandidates({
  matches,
}: {
  matches: ReportMatchSummaryDto[];
}): React.ReactElement {
  return (
    <GlassCard className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Sparkles aria-hidden="true" className="h-4 w-4 text-pink-600 dark:text-pink-400" />
          AI-Assisted Match Candidates
        </h2>
        <Link
          href="/matches"
          className="inline-flex min-h-6 items-center text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline"
        >
          Open Match Center
        </Link>
      </div>

      {matches.length > 0 ? (
        <ul className="space-y-3">
          {matches.map((match) => (
            <li
              key={match.id}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={SCORE_PILL_CLASS}>{match.overallScore}% AI-Assisted</span>
                <StatusBadge status={match.confidenceLabel} />
              </div>
              <h3 className="text-sm font-semibold">{match.counterpart.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {match.explanationSummary}
              </p>
              {match.reasons.length > 0 && (
                <ul aria-label="Match reasons" className="flex flex-wrap gap-1.5">
                  {match.reasons.map((reason) => (
                    <li
                      key={reason}
                      className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-800 dark:text-violet-300"
                    >
                      {reason}
                    </li>
                  ))}
                </ul>
              )}
              <ButtonLink
                variant="secondary"
                href={`/verify/${match.id}`}
                aria-label={`Start Ownership Verification for ${match.counterpart.title}`}
                className="w-full text-xs py-2 mt-1"
              >
                Start Ownership Verification
              </ButtonLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          No automated matches linked yet. AI Matching scans continuously.
        </p>
      )}
    </GlassCard>
  );
}
