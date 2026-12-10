"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck, ShieldQuestion } from "lucide-react";
import { EmptyState, GlassCard, SecondaryButton, StatusBadge } from "@/components/ui";
import { useApp } from "@/components/providers";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { LoadingState } from "@/components/auth/loading-state";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { useApiResource } from "@/components/auth/use-api-resource";
import { AttemptHistory } from "@/components/verify/attempt-history";
import { VerificationForm } from "@/components/verify/verification-form";
import { LatestResult, VerifiedPanel } from "@/components/verify/verification-result";
import type {
  VerificationAnswer,
  VerifyResponse,
  VerifySubmitResponse,
} from "@/components/verify/types";
import { ApiClientError, apiFetch, getErrorMessage } from "@/lib/api-client";
import { MATCH_STATUS, VERIFICATION_OUTCOME } from "@/lib/constants";
import { canAttemptVerification } from "@/lib/state-machines";

const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const PAGE_TITLE = "Confirm True Ownership";

/** Why the viewer sees no answer form (finder, staff, or a decided match). */
function ineligibleReason(status: string, serverMessage: string): string {
  if (serverMessage) return serverMessage;
  if (!canAttemptVerification(status)) {
    return `This match is ${status.replace(/_/g, " ").toLowerCase()}, so it no longer accepts verification attempts.`;
  }
  return "Only the person who reported this item lost can answer its ownership questions. Finders and campus staff can follow progress here.";
}

function BackToMatches(): ReactElement {
  return (
    <Link
      href="/matches"
      className="inline-flex min-h-6 items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to AI Match Center
    </Link>
  );
}

/** Ownership verification challenge for one match (`/verify/[matchId]`). */
export function VerifyView({ matchId }: { matchId: string }): ReactElement {
  const { user, authLoading } = useApp();
  const challenge = useApiResource<VerifyResponse>(
    !authLoading && user ? `/api/verify/${encodeURIComponent(matchId)}` : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  /** Server refusal (403) for this viewer; replaces the form with an explanation. */
  const [refusal, setRefusal] = useState("");
  const [lastResult, setLastResult] = useState<VerifySubmitResponse | null>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const lastAttemptId = lastResult?.attempt.id;

  // Announce the outcome by moving focus to the result heading.
  useEffect(() => {
    if (lastAttemptId) resultHeadingRef.current?.focus();
  }, [lastAttemptId]);

  async function submitAnswers(answers: VerificationAnswer[]): Promise<void> {
    setSubmitting(true);
    setSubmitError("");
    try {
      const result = await apiFetch<VerifySubmitResponse>(
        `/api/verify/${encodeURIComponent(matchId)}`,
        { method: "POST", json: { answers } }
      );
      setLastResult(result);
      challenge.reload();
    } catch (err) {
      const message = getErrorMessage(err, "Verification submission failed.");
      if (err instanceof ApiClientError && err.status === HTTP_FORBIDDEN) {
        setRefusal(message);
      } else {
        setSubmitError(message);
        // 409: the match or its questions changed; refresh what may be submitted.
        if (err instanceof ApiClientError && err.status === HTTP_CONFLICT) challenge.reload();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || challenge.loading) {
    return <LoadingState label="Loading verification questions…" />;
  }

  if (!user) {
    return (
      <SignInRequired
        pageTitle="Ownership verification"
        icon={Lock}
        title="Sign in to verify ownership"
        description="Ownership verification is protected per account and rate-limited against guessing."
      />
    );
  }

  const data = challenge.data;
  if (!data) {
    const status = challenge.errorStatus;
    if (status === HTTP_NOT_FOUND || status === HTTP_FORBIDDEN) {
      return (
        <section aria-labelledby="verify-unavailable-title" className="max-w-xl mx-auto py-8">
          <h1 id="verify-unavailable-title" className="sr-only">
            Ownership verification
          </h1>
          <EmptyState
            icon={<ShieldQuestion className="h-7 w-7" aria-hidden="true" />}
            title={
              status === HTTP_NOT_FOUND ? "Match record not found" : "Verification unavailable"
            }
            description={
              status === HTTP_NOT_FOUND
                ? "This match may have been removed or is unavailable."
                : challenge.error
            }
            action={
              <ButtonLink href="/matches" variant="secondary">
                Back to Match Center
              </ButtonLink>
            }
          />
        </section>
      );
    }
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold">{PAGE_TITLE}</h1>
        <FormFeedback message={challenge.error || "Could not load this verification."} />
        <SecondaryButton type="button" onClick={challenge.reload}>
          Try again
        </SecondaryButton>
      </div>
    );
  }

  const matchStatus = data.match.status;
  const latest = data.attempts[0];
  const verifiedAttempt = [lastResult?.attempt, latest].find(
    (a) => a?.outcome === VERIFICATION_OUTCOME.VERIFIED
  );
  const isVerified =
    matchStatus === MATCH_STATUS.VERIFIED ||
    matchStatus === MATCH_STATUS.RECOVERED ||
    verifiedAttempt !== undefined;
  const canSubmit = !refusal && (data.canSubmit ?? true);
  const recoveryCaseId = lastResult?.recoveryCase?.id ?? data.match.recoveryCase?.id ?? null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <BackToMatches />

      <GlassCard className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Verification Agent Challenge
            </span>
            <h1 className="text-2xl font-bold mt-0.5">{PAGE_TITLE}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Matching: <strong>{data.match.foundReport.title}</strong> (
              {data.match.foundReport.publicAreaLabel})
            </p>
          </div>
          <StatusBadge status={matchStatus} />
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <Lock
            className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <p>
            Expected answers from the finder&apos;s private report are never displayed. Attempts are
            rate-limited and recorded in the security audit log.
          </p>
        </div>

        {isVerified ? (
          <VerifiedPanel
            attempt={verifiedAttempt}
            recoveryCaseId={recoveryCaseId}
            headingRef={resultHeadingRef}
          />
        ) : (
          <>
            {lastResult && (
              <LatestResult attempt={lastResult.attempt} headingRef={resultHeadingRef} />
            )}
            {canSubmit ? (
              <VerificationForm
                questions={data.questions}
                submitting={submitting}
                error={submitError}
                onSubmit={(answers) => void submitAnswers(answers)}
              />
            ) : (
              <FormFeedback tone="info" message={ineligibleReason(matchStatus, refusal)} />
            )}
          </>
        )}

        {data.attempts.length > 0 && <AttemptHistory attempts={data.attempts} />}
      </GlassCard>
    </div>
  );
}
