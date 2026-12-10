"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { LoadingRegion, SecondaryButton, SkeletonCard } from "@/components/ui";
import type { AdminOverview } from "@/types/admin";
import { AdminCharts } from "./admin-charts";
import { AdminHeader } from "./admin-header";
import { AdminKpis } from "./admin-kpis";
import { AdminTabs, type TabDefinition } from "./admin-tabs";
import { AuditTab } from "./audit-tab";
import { ClaimsTab } from "./claims-tab";
import { FlagsTab } from "./flags-tab";
import { LocationsTab } from "./locations-tab";
import { ReportsTab } from "./reports-tab";
import { UsersTab } from "./users-tab";
import { useAdminAction, type RunAdminAction } from "./use-admin-action";
import { useAdminOverview } from "./use-admin-overview";

type AdminTabId = "reports" | "claims" | "flags" | "locations" | "users" | "audit";

function buildTabs(data: AdminOverview): Array<TabDefinition<AdminTabId>> {
  const tabs: Array<TabDefinition<AdminTabId> | null> = [
    { id: "reports", label: "Reports & Manual Link" },
    {
      id: "claims",
      label: "Manual Claims Review",
      badge: { count: data.kpis.pendingClaims, label: "pending", tone: "amber" },
    },
    {
      id: "flags",
      label: "Safety & Flags",
      badge: { count: data.kpis.suspiciousActivity, label: "open", tone: "rose" },
    },
    { id: "locations", label: "Campus Locations" },
    // Account management is ADMIN-only; staff never receive user data.
    data.canManageUsers ? { id: "users", label: "Users & Roles" } : null,
    { id: "audit", label: "Audit Logs" },
  ];
  return tabs.filter((t): t is TabDefinition<AdminTabId> => t !== null);
}

interface ManagementTabsProps {
  data: AdminOverview;
  viewerId: string;
  busy: boolean;
  onAction: RunAdminAction;
}

function ManagementTabs({
  data,
  viewerId,
  busy,
  onAction,
}: ManagementTabsProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<AdminTabId>("reports");
  const tabs = useMemo(() => buildTabs(data), [data]);

  const renderPanel = (id: AdminTabId): React.ReactNode => {
    switch (id) {
      case "reports":
        return <ReportsTab reports={data.reports} busy={busy} onAction={onAction} />;
      case "claims":
        return <ClaimsTab claims={data.pendingClaims} busy={busy} onAction={onAction} />;
      case "flags":
        return <FlagsTab flags={data.flags} busy={busy} onAction={onAction} />;
      case "locations":
        return <LocationsTab locations={data.locations} busy={busy} onAction={onAction} />;
      case "users":
        return <UsersTab users={data.users} viewerId={viewerId} busy={busy} onAction={onAction} />;
      case "audit":
        return <AuditTab logs={data.auditLogs} />;
    }
  };

  return (
    <section aria-labelledby="admin-management-heading">
      <h2 id="admin-management-heading" className="sr-only">
        Case management
      </h2>
      <AdminTabs
        label="Admin management sections"
        idPrefix="admin"
        tabs={tabs}
        activeId={activeTab}
        onChange={setActiveTab}
        renderPanel={renderPanel}
      />
    </section>
  );
}

function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <div role="alert" className="glass-card mx-auto max-w-xl space-y-3 rounded-2xl p-6 text-center">
      <AlertTriangle
        aria-hidden="true"
        className="mx-auto h-6 w-6 text-rose-700 dark:text-rose-300"
      />
      <h1 className="text-lg font-bold">Could not load the admin dashboard</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
      <SecondaryButton onClick={onRetry}>Try again</SecondaryButton>
    </div>
  );
}

/** Shown when a refresh fails but previously loaded data is still on screen. */
function StaleDataNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200"
    >
      <span>{message} Showing the last loaded data.</span>
      <SecondaryButton onClick={onRetry} className="min-h-8 px-3 py-1 text-xs">
        Refresh
      </SecondaryButton>
    </div>
  );
}

/** Loading skeleton announced once to assistive technology. */
export function AdminLoading(): React.ReactElement {
  return (
    <LoadingRegion label="Loading admin dashboard…" className="space-y-4">
      <SkeletonCard />
      <SkeletonCard />
    </LoadingRegion>
  );
}

/** Staff console: header, KPIs, charts and the management tabs. */
export function AdminConsole({ viewerId }: { viewerId: string }): React.ReactElement {
  const { data, loading, error, reload } = useAdminOverview();
  const { run, busy } = useAdminAction(reload);

  if (loading && !data) return <AdminLoading />;
  if (!data) {
    return <LoadError message={error ?? "Unknown error."} onRetry={() => void reload()} />;
  }

  return (
    <div className="space-y-6">
      <AdminHeader scope={data.scope} />
      {error && <StaleDataNotice message={error} onRetry={() => void reload()} />}
      <AdminKpis kpis={data.kpis} />
      <AdminCharts charts={data.charts} />
      <ManagementTabs data={data} viewerId={viewerId} busy={busy} onAction={run} />
    </div>
  );
}
