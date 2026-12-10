"use client";

import React from "react";
import type { AuthUser } from "@/components/providers";
import { LoadingRegion, SkeletonCard } from "@/components/ui";
import { ErrorNotice } from "@/components/items/error-notice";
import { useApiResource } from "@/components/items/use-api-resource";
import type { DashboardResponse } from "@/types/api";
import { AgentActivityCard } from "./agent-activity-card";
import { DashboardHeader } from "./dashboard-header";
import { MatchAlertsCard } from "./match-alerts-card";
import { RecentReportsCard } from "./recent-reports-card";
import { RecoveryProgressCard } from "./recovery-progress-card";
import { SignInPrompt } from "./sign-in-prompt";
import { SummaryCards } from "./summary-cards";

const UNAUTHORIZED = 401;
const SUMMARY_SKELETONS = 4;

/** Skeleton announced as a loading status while auth or dashboard data loads. */
export function DashboardSkeleton(): React.ReactElement {
  return (
    <LoadingRegion label="Loading your dashboard…">
      <div aria-hidden="true" className="space-y-6">
        <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-white/10 motion-safe:animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: SUMMARY_SKELETONS }, (_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Signed-out state of the dashboard; the prompt doubles as the page `h1`. */
export function DashboardSignIn({ onSignedIn }: { onSignedIn?: () => void }): React.ReactElement {
  return (
    <div className="max-w-2xl mx-auto py-8">
      <SignInPrompt
        headingLevel={1}
        onSignedIn={onSignedIn}
        title="Sign in to view your personal dashboard"
        description="Sign in with your campus credentials to track your reports, matches and recoveries."
      />
    </div>
  );
}

/** Personal dashboard for a signed-in user. */
export function DashboardContent({ user }: { user: AuthUser }): React.ReactElement {
  const { data, loading, error, errorStatus, reload } =
    useApiResource<DashboardResponse>("/api/dashboard");

  if (loading) return <DashboardSkeleton />;
  if (errorStatus === UNAUTHORIZED) return <DashboardSignIn onSignedIn={reload} />;

  const firstName = user.name.split(" ")[0] ?? user.name;

  return (
    <div className="space-y-6">
      <DashboardHeader firstName={firstName} institutionName={user.institution?.name ?? null} />

      {error || !data ? (
        <ErrorNotice
          title="Your dashboard could not be loaded"
          message={error ?? "Please try again."}
          onRetry={reload}
        />
      ) : (
        <>
          <SummaryCards summary={data.summary} />
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <MatchAlertsCard alerts={data.matchAlerts} />
              <RecentReportsCard reports={data.recentReports} />
              <RecoveryProgressCard cases={data.recoveryCases} />
            </div>
            <div className="lg:col-span-4 space-y-6">
              <AgentActivityCard entries={data.aiActivity} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
