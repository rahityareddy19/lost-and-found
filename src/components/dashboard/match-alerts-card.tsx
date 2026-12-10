import React from "react";
import { Sparkles } from "lucide-react";
import { ButtonLink, GlassCard, StatusBadge } from "@/components/ui";
import { SCORE_PILL_CLASS } from "@/components/matches/match-constants";
import { MATCH_STATUS } from "@/lib/constants";
import type { MatchAlertDto } from "@/types/api";
import { SectionHeader } from "./section-header";

const MAX_REASONS = 3;

/** The claimant can still verify ownership until the match is verified or closed. */
function canVerify(alert: MatchAlertDto): boolean {
  return (
    alert.isUserOwner &&
    alert.status !== MATCH_STATUS.VERIFIED &&
    alert.status !== MATCH_STATUS.RECOVERED
  );
}

function AlertAction({ alert }: { alert: MatchAlertDto }): React.ReactElement {
  const pair = `${alert.lostTitle} and ${alert.foundTitle}`;
  return canVerify(alert) ? (
    <ButtonLink
      href={`/verify/${alert.id}`}
      variant="primary"
      aria-label={`Verify Ownership: ${pair}`}
      className="text-xs px-3 py-2"
    >
      Verify Ownership
    </ButtonLink>
  ) : (
    <ButtonLink
      variant="secondary"
      href="/matches"
      aria-label={`Inspect Match: ${pair}`}
      className="text-xs px-3 py-2"
    >
      Inspect Match
    </ButtonLink>
  );
}

/** The user's highest-scoring non-rejected matches. */
export function MatchAlertsCard({ alerts }: { alerts: MatchAlertDto[] }): React.ReactElement {
  return (
    <GlassCard className="space-y-4">
      <SectionHeader
        title="AI-Assisted Match Alerts"
        icon={<Sparkles aria-hidden="true" className="h-5 w-5 text-pink-600 dark:text-pink-400" />}
        href="/matches"
        linkText="Open Match Center"
      />

      {alerts.length > 0 ? (
        <ul className="space-y-3">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={SCORE_PILL_CLASS}>{alert.overallScore}% AI-Assisted</span>
                  <StatusBadge status={alert.confidenceLabel} />
                  <StatusBadge status={alert.status} />
                </div>
                <h3 className="text-sm font-semibold">
                  {alert.lostTitle} <span aria-hidden="true">↔</span>
                  <span className="sr-only">matched with</span> {alert.foundTitle}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {alert.reasons.slice(0, MAX_REASONS).join(" · ")}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <AlertAction alert={alert} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No match alerts yet. Matching Agent continues scanning automatically.
        </p>
      )}
    </GlassCard>
  );
}
