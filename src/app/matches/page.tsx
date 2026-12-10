"use client";

import React, { useCallback, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/ui";
import { useApp } from "@/components/providers";
import { SkeletonList } from "@/components/items/loading-state";
import { SignInPrompt } from "@/components/dashboard/sign-in-prompt";
import { MatchCenterHeader, MatchDisclaimer } from "@/components/matches/match-center-header";
import { MatchList } from "@/components/matches/match-list";
import { WeightsPanel } from "@/components/matches/weights-panel";
import { useMatchCenter } from "@/components/matches/use-matches";
import type { MatchScope } from "@/components/matches/match-constants";
import { ROLES } from "@/lib/constants";
import type { MatchDto } from "@/types/api";

const WEIGHTS_PANEL_ID = "match-weights-panel";

/** AI Match Center: explainable potential matches with confirm/reject/verify workflow. */
export default function MatchCenterPage(): React.ReactElement {
  const { user, authLoading } = useApp();
  const [requestedScope, setScope] = useState<MatchScope>("all");
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<MatchDto | null>(null);

  const isStaff = user?.role === ROLES.STAFF || user?.role === ROLES.ADMIN;
  // The API only honours `scope=all` for staff; everyone else sees their own matches.
  const scope: MatchScope = isStaff ? requestedScope : "mine";
  const center = useMatchCenter(scope, user !== null);
  const signedIn = user !== null && !center.unauthorized;

  // The API enforces authorization; `canAct` only hides controls that would be refused.
  const canManage = useCallback(
    (match: MatchDto): boolean => isStaff || (match.canAct ?? true),
    [isStaff]
  );

  function renderBody(): React.ReactNode {
    if (authLoading) {
      return <SkeletonList label="Loading Match Center…" count={2} className="space-y-4" />;
    }
    if (!signedIn) {
      return (
        <SignInPrompt
          onSignedIn={center.reload}
          title="Sign in to view AI-assisted matches"
          description="Matches reference private report details, so the Match Center is available to signed-in campus members."
        />
      );
    }
    return (
      <>
        <WeightsPanel id={WEIGHTS_PANEL_ID} open={weightsOpen} onApply={center.applyWeights} />
        <MatchList
          matches={center.matches}
          loading={center.loading}
          error={center.error}
          scope={scope}
          pendingMatchId={center.pendingMatchId}
          canManage={canManage}
          onRetry={center.reload}
          onShowAll={isStaff ? () => setScope("all") : undefined}
          onAction={(match, action) => void center.runAction(match, action)}
          onRequestReject={setRejectTarget}
        />
      </>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <MatchCenterHeader
          signedIn={signedIn}
          scope={scope}
          showScopeToggle={isStaff}
          onScopeChange={setScope}
          weightsOpen={weightsOpen}
          onToggleWeights={() => setWeightsOpen((open) => !open)}
          weightsPanelId={WEIGHTS_PANEL_ID}
        />
        <MatchDisclaimer />
        {renderBody()}
      </div>

      <ConfirmDialog
        open={rejectTarget !== null}
        title="Reject this potential match?"
        description={
          rejectTarget
            ? `Rejecting tells the Matching Agent that "${rejectTarget.lostReport.title}" and "${rejectTarget.foundReport.title}" are not the same item. You can still browse or report again later.`
            : ""
        }
        confirmLabel="Reject Match"
        destructive
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (rejectTarget) void center.runAction(rejectTarget, "REJECT");
          setRejectTarget(null);
        }}
      />
    </AppShell>
  );
}
