"use client";

import React, { useMemo } from "react";
import { REPORT_KIND } from "@/lib/admin/constants";
import type { AdminReportRow } from "@/types/admin";
import { LinkReportsForm } from "./link-reports-form";
import { ReportsTable } from "./reports-table";
import type { RunAdminAction } from "./use-admin-action";

interface ReportsTabProps {
  reports: readonly AdminReportRow[];
  busy: boolean;
  onAction: RunAdminAction;
}

/** "Reports & Manual Link" panel: manual pairing form plus the moderation table. */
export function ReportsTab({ reports, busy, onAction }: ReportsTabProps): React.ReactElement {
  const { lost, found } = useMemo(
    () => ({
      lost: reports.filter((r) => r.type === REPORT_KIND.LOST),
      found: reports.filter((r) => r.type === REPORT_KIND.FOUND),
    }),
    [reports]
  );

  return (
    <div className="space-y-5">
      <LinkReportsForm lostReports={lost} foundReports={found} busy={busy} onAction={onAction} />
      <ReportsTable reports={reports} busy={busy} onAction={onAction} />
    </div>
  );
}
