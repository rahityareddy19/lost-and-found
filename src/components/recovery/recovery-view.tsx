"use client";

import { useCallback, useEffect, type ReactElement } from "react";
import { PackageCheck, ShieldCheck } from "lucide-react";
import { EmptyState, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { LoadingState } from "@/components/auth/loading-state";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { useApiResource } from "@/components/auth/use-api-resource";
import { RecoveryCaseCard } from "@/components/recovery/recovery-case-card";
import type { RecoveryResponse, UpdateCase } from "@/components/recovery/types";
import { apiFetch, getErrorMessage } from "@/lib/api-client";

/** Safe Recovery Coordination: every recovery case the viewer can act on. */
export function RecoveryView(): ReactElement {
  const { user, authLoading, toast } = useApp();
  const recovery = useApiResource<RecoveryResponse>(!authLoading && user ? "/api/recovery" : null);
  const { reload } = recovery;
  const hasData = recovery.data !== null;

  const updateCase = useCallback<UpdateCase>(
    async (caseId, update, successMessage) => {
      try {
        await apiFetch(`/api/recovery/${encodeURIComponent(caseId)}`, {
          method: "PATCH",
          json: update,
        });
        toast({ type: "success", title: successMessage });
        reload();
        return { ok: true, message: successMessage };
      } catch (err) {
        return { ok: false, message: getErrorMessage(err, "Recovery update failed.") };
      }
    },
    [reload, toast]
  );

  // `/recovery/[id]` redirects to `/recovery#case-<id>`: once the cases have
  // rendered, bring that case into view and move focus to it.
  useEffect(() => {
    if (!hasData) return;
    const anchor = window.location.hash.slice(1);
    if (!anchor) return;
    const target = document.getElementById(anchor);
    target?.scrollIntoView({ block: "start" });
    target?.focus({ preventScroll: true });
  }, [hasData]);

  if (authLoading || recovery.loading) {
    return <LoadingState label="Loading recovery cases…" cards={2} />;
  }

  if (!user) {
    return (
      <SignInRequired
        pageTitle="Safe Recovery Coordination"
        icon={PackageCheck}
        title="Sign in to coordinate recovery"
        description="Schedule safe campus handovers, confirm returns, and close cases."
      />
    );
  }

  const cases = recovery.data?.cases ?? [];
  const safeHubs = recovery.data?.safeHubs ?? [];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Recovery Coordinator Agent
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">Safe Recovery Coordination</h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Always exchange items at staffed public Campus Safe Hubs with dual-party confirmation.
        </p>
      </div>

      <FormFeedback message={recovery.error} />
      {recovery.error && (
        <SecondaryButton type="button" onClick={reload}>
          Try again
        </SecondaryButton>
      )}

      {cases.length === 0 && !recovery.error ? (
        <EmptyState
          icon={<PackageCheck className="h-7 w-7" aria-hidden="true" />}
          title="No active recovery cases yet"
          description="Once ownership verification succeeds on a match, a guided recovery case opens here."
          action={<ButtonLink href="/matches">View AI Match Center</ButtonLink>}
        />
      ) : (
        <div className="space-y-6">
          {cases.map((rc) => (
            <RecoveryCaseCard
              key={rc.id}
              recoveryCase={rc}
              safeHubs={safeHubs}
              currentUserId={user.id}
              onUpdate={updateCase}
            />
          ))}
        </div>
      )}
    </div>
  );
}
