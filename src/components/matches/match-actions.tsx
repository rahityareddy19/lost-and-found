import React from "react";
import { Check, PackageCheck, ShieldCheck, X } from "lucide-react";
import { ButtonLink, GradientButton, SecondaryButton } from "@/components/ui";
import { MATCH_STATUS } from "@/lib/constants";
import type { MatchAction, MatchDto } from "@/types/api";
import { isMatchClosed } from "./match-constants";

/**
 * Confirm / reject / verify / recover controls for one match. Every control
 * repeats across cards, so each gets an accessible name that starts with its
 * visible text (WCAG 2.5.3) and adds the item pair for context.
 */
export function MatchActions({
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
}): React.ReactElement | null {
  const pair = `${match.lostReport.title} and ${match.foundReport.title}`;
  const showWorkflow = canManage && !isMatchClosed(match.status);
  const verified = match.status === MATCH_STATUS.VERIFIED;
  // Only the lost-report owner may confirm or verify; the API returns 403 otherwise.
  const isClaimant = match.isClaimant === true;

  if (!showWorkflow && !match.recoveryCase) return null;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
      {showWorkflow && (
        <>
          {!isClaimant && !verified && (
            <p className="mr-auto text-xs text-slate-600 dark:text-slate-400">
              Waiting for the owner to verify ownership.
            </p>
          )}
          {isClaimant && match.status === MATCH_STATUS.PENDING && (
            <SecondaryButton
              type="button"
              disabled={pending}
              onClick={() => onAction(match, "CONFIRM")}
              aria-label={`Confirm Potential Match: ${pair}`}
              className="text-xs"
            >
              <Check
                aria-hidden="true"
                className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
              />
              Confirm Potential Match
            </SecondaryButton>
          )}
          <SecondaryButton
            type="button"
            disabled={pending}
            onClick={() => onRequestReject(match)}
            aria-label={`Reject Match: ${pair}`}
            className="text-xs text-rose-700 dark:text-rose-300 border-rose-500/25"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
            Reject Match
          </SecondaryButton>
          {verified && (
            <GradientButton
              type="button"
              disabled={pending}
              onClick={() => onAction(match, "START_RECOVERY")}
              aria-label={`Open Recovery Workflow: ${pair}`}
              className="text-xs"
            >
              <PackageCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Open Recovery Workflow
            </GradientButton>
          )}
          {!verified && isClaimant && (
            <ButtonLink
              href={`/verify/${match.id}`}
              variant="primary"
              aria-label={`Answer Verification Questions: ${pair}`}
              className="text-xs"
            >
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Answer Verification Questions
            </ButtonLink>
          )}
        </>
      )}
      {match.recoveryCase && (
        <ButtonLink
          variant="secondary"
          href={`/recovery/${match.recoveryCase.id}`}
          aria-label={`Recovery: ${match.recoveryCase.caseCode} for ${pair}`}
          className="text-xs"
        >
          Recovery: {match.recoveryCase.caseCode}
        </ButtonLink>
      )}
    </div>
  );
}
