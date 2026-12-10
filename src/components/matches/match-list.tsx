"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { EmptyState, SecondaryButton } from "@/components/ui";
import { ErrorNotice } from "@/components/items/error-notice";
import { SkeletonList } from "@/components/items/loading-state";
import type { MatchAction, MatchDto } from "@/types/api";
import { MatchCard } from "./match-card";
import type { MatchScope } from "./match-constants";

function matchCountText(loading: boolean, count: number): string {
  if (loading) return "Updating matches…";
  return count === 1 ? "1 potential match" : `${count} potential matches`;
}

/** Results region of the Match Center (loading, error, empty and list states). */
export function MatchList({
  matches,
  loading,
  error,
  scope,
  pendingMatchId,
  canManage,
  onRetry,
  onShowAll,
  onAction,
  onRequestReject,
}: {
  matches: MatchDto[] | null;
  loading: boolean;
  error: string | null;
  scope: MatchScope;
  pendingMatchId: string | null;
  canManage: (match: MatchDto) => boolean;
  onRetry: () => void;
  /** Switch to campus-wide matches; omit when the viewer may not (non-staff). */
  onShowAll?: () => void;
  onAction: (match: MatchDto, action: MatchAction) => void;
  onRequestReject: (match: MatchDto) => void;
}): React.ReactElement {
  let content: React.ReactNode;
  if (error) {
    content = <ErrorNotice title="Matches could not be loaded" message={error} onRetry={onRetry} />;
  } else if (matches === null) {
    content = <SkeletonList label="Loading potential matches…" count={2} className="space-y-4" />;
  } else if (matches.length === 0) {
    content = (
      <EmptyState
        headingLevel={3}
        icon={<Sparkles aria-hidden="true" className="h-7 w-7" />}
        title="No potential matches in this view"
        description={
          onShowAll
            ? "Switch to All Campus matches or submit a new lost/found report for the Matching Agent to analyze."
            : "Submit a new lost or found report and the Matching Agent will suggest potential matches here."
        }
        action={
          scope === "mine" && onShowAll ? (
            <SecondaryButton type="button" onClick={onShowAll}>
              View All Campus Matches
            </SecondaryButton>
          ) : undefined
        }
      />
    );
  } else {
    content = (
      <ul role="list" className="space-y-5">
        {matches.map((match) => (
          <li key={match.id}>
            <MatchCard
              match={match}
              canManage={canManage(match)}
              pending={pendingMatchId === match.id}
              onAction={onAction}
              onRequestReject={onRequestReject}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="match-list-heading" aria-busy={loading} className="space-y-3">
      <h2 id="match-list-heading" className="sr-only">
        Potential matches
      </h2>
      <p role="status" className="sr-only">
        {error || matches === null ? "" : matchCountText(loading, matches.length)}
      </p>
      {content}
    </section>
  );
}
