import type { ReactElement, Ref } from "react";
import { AlertTriangle, CheckCircle2, ShieldQuestion } from "lucide-react";
import { ButtonLink } from "@/components/auth/button-link";
import { VERIFICATION_OUTCOME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { caseAnchorId } from "@/components/recovery/types";
import { OUTCOME_COPY, outcomeLabel, type VerificationAttempt } from "@/components/verify/types";

interface VerifiedPanelProps {
  attempt: VerificationAttempt | undefined;
  recoveryCaseId: string | null;
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Success state: ownership verified, with next steps. */
export function VerifiedPanel({
  attempt,
  recoveryCaseId,
  headingRef,
}: VerifiedPanelProps): ReactElement {
  return (
    <section
      aria-labelledby="verified-title"
      className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 space-y-3"
    >
      <h2
        id="verified-title"
        ref={headingRef}
        tabIndex={-1}
        className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold focus:outline-none"
      >
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        Ownership Verified
        {attempt ? ` (${attempt.score}% alignment)` : ""}
      </h2>
      <p className="text-xs text-slate-700 dark:text-slate-300">
        {attempt?.aiEvaluation ||
          "Verification Agent confirmed sufficient private detail alignment."}
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <ButtonLink
          href={recoveryCaseId ? `/recovery#${caseAnchorId(recoveryCaseId)}` : "/recovery"}
        >
          Proceed to Recovery Coordination
        </ButtonLink>
        <ButtonLink href="/messages" variant="secondary">
          Open Safe Messaging
        </ButtonLink>
      </div>
    </section>
  );
}

interface LatestResultProps {
  attempt: VerificationAttempt;
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Result of the attempt just submitted when it did not verify ownership. */
export function LatestResult({ attempt, headingRef }: LatestResultProps): ReactElement {
  const review = attempt.outcome === VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW;
  const Icon = review ? ShieldQuestion : AlertTriangle;
  const guidance =
    attempt.outcome in OUTCOME_COPY
      ? OUTCOME_COPY[attempt.outcome as keyof typeof OUTCOME_COPY].guidance
      : "";
  return (
    <section
      aria-labelledby="latest-result-title"
      className={cn(
        "rounded-2xl border p-4 space-y-1.5 text-xs",
        review
          ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
          : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
      )}
    >
      <h2
        id="latest-result-title"
        ref={headingRef}
        tabIndex={-1}
        className="flex items-center gap-2 text-sm font-bold focus:outline-none"
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        Result: {outcomeLabel(attempt.outcome)} ({attempt.score}% alignment)
      </h2>
      <p>{attempt.aiEvaluation}</p>
      {guidance && <p className="font-semibold">{guidance}</p>}
    </section>
  );
}
