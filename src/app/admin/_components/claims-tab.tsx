"use client";

import React, { useId, useState } from "react";
import { Shield } from "lucide-react";
import {
  ConfirmDialog,
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  StatusBadge,
} from "@/components/ui";
import { ADMIN_ACTIONS, CLAIM_DECISIONS } from "@/lib/admin/constants";
import { cn } from "@/lib/utils";
import type { AdminClaimReview } from "@/types/admin";
import { mutedTextClassName } from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface ClaimsTabProps {
  claims: readonly AdminClaimReview[];
  busy: boolean;
  onAction: RunAdminAction;
}

function ClaimAnswers({ claim }: { claim: AdminClaimReview }): React.ReactElement {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-900/[0.03] p-3 dark:border-white/10 dark:bg-white/[0.04]">
      <h4 className="mb-1 font-semibold text-cyan-800 dark:text-cyan-300">
        Claimant&apos;s Submitted Answers
      </h4>
      {claim.answers.length === 0 ? (
        <p className={mutedTextClassName}>No answers were recorded.</p>
      ) : (
        <dl className="space-y-1.5">
          {claim.answers.map((a, index) => (
            <div key={`${claim.id}-${index}`}>
              <dt className={mutedTextClassName}>{a.question}</dt>
              <dd className="break-words text-slate-800 dark:text-slate-200">{a.answer}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function ClaimCard({
  claim,
  busy,
  onAction,
}: {
  claim: AdminClaimReview;
  busy: boolean;
  onAction: RunAdminAction;
}): React.ReactElement {
  const headingId = useId();
  const [confirmDecline, setConfirmDecline] = useState(false);
  const item = `${claim.foundReport.title} (${claim.foundReport.reportCode})`;
  const decide = (decision: (typeof CLAIM_DECISIONS)[keyof typeof CLAIM_DECISIONS]): void => {
    const approved = decision === CLAIM_DECISIONS.APPROVE;
    void onAction(
      { action: ADMIN_ACTIONS.REVIEW_CLAIM, attemptId: claim.id, decision },
      approved ? "Claim approved and recovery case opened!" : "Claim declined"
    );
  };

  return (
    <GlassCard
      as="article"
      aria-labelledby={headingId}
      className="space-y-3 border-amber-500/30 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id={headingId} className="text-sm font-bold">
            Claim by {claim.claimantName}
          </h3>
          <p className={cn("text-xs", mutedTextClassName)}>
            Item: {item} · Lost report {claim.lostReport.reportCode} · AI score: {claim.score}%
          </p>
        </div>
        <StatusBadge status={claim.outcome} />
      </div>

      {claim.aiEvaluation && (
        <p className={cn("text-xs", mutedTextClassName)}>{claim.aiEvaluation}</p>
      )}

      <div className="grid gap-3 text-xs md:grid-cols-2">
        <ClaimAnswers claim={claim} />
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <h4 className="mb-1 font-semibold text-amber-800 dark:text-amber-300">
            Finder&apos;s Sealed Verification Reference (Staff Only)
          </h4>
          <p className="break-words text-slate-800 dark:text-slate-200">
            {claim.foundReport.privateVerification}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <SecondaryButton
          disabled={busy}
          aria-label={`Decline claim by ${claim.claimantName} for ${item}`}
          onClick={() => setConfirmDecline(true)}
          className="border-rose-500/40 text-xs text-rose-800 dark:text-rose-300"
        >
          Decline Claim
        </SecondaryButton>
        <GradientButton
          disabled={busy}
          aria-label={`Approve Ownership & Start Recovery for claim by ${claim.claimantName} on ${item}`}
          onClick={() => decide(CLAIM_DECISIONS.APPROVE)}
          className="text-xs"
        >
          Approve Ownership &amp; Start Recovery
        </GradientButton>
      </div>

      <ConfirmDialog
        open={confirmDecline}
        destructive
        title="Decline this ownership claim?"
        description={`${claim.claimantName} will be told staff could not confirm ownership of ${item}, and this match will be closed as rejected.`}
        confirmLabel="Decline claim"
        onCancel={() => setConfirmDecline(false)}
        onConfirm={() => {
          setConfirmDecline(false);
          decide(CLAIM_DECISIONS.REJECT);
        }}
      />
    </GlassCard>
  );
}

/** Claims the Verification Agent escalated for a human decision. */
export function ClaimsTab({ claims, busy, onAction }: ClaimsTabProps): React.ReactElement {
  if (claims.length === 0) {
    return (
      <EmptyState
        headingLevel={3}
        icon={<Shield className="h-6 w-6" />}
        title="No pending manual verification reviews"
        description="Borderline verification attempts escalated by the Verification Agent appear here."
      />
    );
  }
  return (
    <div className="space-y-4">
      {claims.map((claim) => (
        <ClaimCard key={claim.id} claim={claim} busy={busy} onAction={onAction} />
      ))}
    </div>
  );
}
