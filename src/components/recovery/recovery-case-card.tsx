"use client";

import { useCallback, useState, type ReactElement } from "react";
import { GlassCard, StatusBadge } from "@/components/ui";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { HandoverPlanner } from "@/components/recovery/handover-planner";
import { ReturnConfirmation, type CaseRole } from "@/components/recovery/return-confirmation";
import { StageTimeline } from "@/components/recovery/stage-timeline";
import {
  caseAnchorId,
  stageIndex,
  type RecoveryCaseRow,
  type RecoveryUpdate,
  type SafeHub,
  type UpdateCase,
} from "@/components/recovery/types";
import { RECOVERY_STAGE } from "@/lib/constants";
import { isOwnershipVerified, isRecoveryStage, recoveryStageIndex } from "@/lib/state-machines";

interface RecoveryCaseCardProps {
  recoveryCase: RecoveryCaseRow;
  safeHubs: SafeHub[];
  currentUserId: string;
  onUpdate: UpdateCase;
}

function roleFor(rc: RecoveryCaseRow, userId: string): CaseRole {
  if (rc.ownerId === userId) return "owner";
  if (rc.finderId === userId) return "finder";
  return null;
}

function ClosedSummary({ rc }: { rc: RecoveryCaseRow }): ReactElement {
  return (
    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs flex flex-wrap items-center justify-between gap-2">
      <p className="text-emerald-800 dark:text-emerald-300 font-semibold">
        Returned safely{rc.handoverLocation ? ` at ${rc.handoverLocation}` : ""} ·{" "}
        {rc.rating ? (
          <>
            <span className="sr-only">Rated {rc.rating} out of 5 stars</span>
            <span aria-hidden="true">Rating: {rc.rating}/5 ★</span>
          </>
        ) : (
          "Not rated"
        )}
      </p>
      {rc.feedback && (
        <p className="text-slate-700 dark:text-slate-300 italic">&ldquo;{rc.feedback}&rdquo;</p>
      )}
    </div>
  );
}

/**
 * One recovery case: progress timeline, Safe Hub handover planning and the
 * dual-party confirmation checklist. Controls mirror the server's lifecycle
 * rules so users see why an action is unavailable instead of a failed request.
 */
export function RecoveryCaseCard({
  recoveryCase: rc,
  safeHubs,
  currentUserId,
  onUpdate,
}: RecoveryCaseCardProps): ReactElement {
  const [error, setError] = useState("");
  const role = roleFor(rc, currentUserId);
  const anchorId = caseAnchorId(rc.id);
  const closed = rc.stage === RECOVERY_STAGE.CASE_CLOSED;
  const returned = stageIndex(rc.stage) >= recoveryStageIndex(RECOVERY_STAGE.ITEM_RETURNED);
  const ownershipVerified = isOwnershipVerified(
    rc.match.status,
    isRecoveryStage(rc.stage) ? rc.stage : RECOVERY_STAGE.MATCH_IDENTIFIED
  );
  // Staff who are not participants may manage any case, so only gate participants.
  const lockedForParticipant = role !== null && !ownershipVerified;

  const update = useCallback(
    async (change: RecoveryUpdate, successMessage: string): Promise<boolean> => {
      setError("");
      const result = await onUpdate(rc.id, change, successMessage);
      if (!result.ok) setError(result.message);
      return result.ok;
    },
    [onUpdate, rc.id]
  );

  return (
    <article
      id={anchorId}
      tabIndex={-1}
      aria-labelledby={`${anchorId}-title`}
      className="rounded-2xl scroll-mt-24 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      <GlassCard className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
              {rc.caseCode}
            </span>
            <h2 id={`${anchorId}-title`} className="text-lg font-bold">
              {rc.match.lostReport.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Owner: {rc.owner.name} · Finder: {rc.finder.name} · Custody:{" "}
              {rc.match.foundReport.custodyLocation}
            </p>
          </div>
          <StatusBadge status={rc.stage} />
        </div>

        <StageTimeline stage={rc.stage} />

        <FormFeedback message={error} />

        {lockedForParticipant && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <p>
              {role === "owner"
                ? "Answer the ownership questions to unlock handover planning."
                : "The owner still needs to verify ownership before a handover can be arranged."}
            </p>
            {role === "owner" && (
              <ButtonLink
                href={`/verify/${encodeURIComponent(rc.match.id)}`}
                variant="secondary"
                className="text-xs py-1.5 px-3"
              >
                Verify ownership
              </ButtonLink>
            )}
          </div>
        )}

        {!closed && (
          <div className="grid md:grid-cols-2 gap-4 pt-2">
            {returned ? (
              <p className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 text-xs text-slate-700 dark:text-slate-300">
                Handover completed
                {rc.handoverLocation ? ` at ${rc.handoverLocation}` : ""}
                {rc.handoverTime ? ` (${rc.handoverTime})` : ""}. Handover details are now locked.
              </p>
            ) : (
              <HandoverPlanner
                safeHubs={safeHubs}
                initialLocation={rc.handoverLocation}
                initialTime={rc.handoverTime}
                disabledReason={
                  lockedForParticipant
                    ? "Ownership must be verified before a handover can be arranged."
                    : undefined
                }
                onSave={(change) => update(change, "Handover schedule updated")}
              />
            )}
            <ReturnConfirmation
              recoveryCase={rc}
              role={role}
              ownershipVerified={ownershipVerified}
              onUpdate={update}
            />
          </div>
        )}

        {closed && <ClosedSummary rc={rc} />}
      </GlassCard>
    </article>
  );
}
