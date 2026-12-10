"use client";

import React, { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { GlassCard, StatusBadge, focusRingClassName } from "@/components/ui";
import { MODERATION_STATUS } from "@/lib/constants";
import {
  ADMIN_ACTIONS,
  ADMIN_REPORTS_PAGE_SIZE,
  type MODERATION_DECISIONS,
} from "@/lib/admin/constants";
import { cn, formatDateTime } from "@/lib/utils";
import type { AdminReportRow } from "@/types/admin";
import {
  fieldClassName,
  labelClassName,
  mutedTextClassName,
  panelHeadingClassName,
  rowActionClassName,
  tableBodyClassName,
  tableHeadClassName,
  type ActionTone,
} from "./admin-styles";
import { TablePagination } from "./table-pagination";
import type { RunAdminAction } from "./use-admin-action";

type ModerationDecision = (typeof MODERATION_DECISIONS)[number];

interface ModerationButton {
  status: ModerationDecision;
  label: string;
  tone: ActionTone;
  successMessage: string;
}

const MODERATION_BUTTONS: readonly ModerationButton[] = [
  {
    status: MODERATION_STATUS.APPROVED,
    label: "Approve",
    tone: "success",
    successMessage: "Report approved",
  },
  {
    status: MODERATION_STATUS.HIDDEN,
    label: "Hide",
    tone: "warning",
    successMessage: "Report hidden from public",
  },
  {
    status: MODERATION_STATUS.ARCHIVED,
    label: "Archive",
    tone: "neutral",
    successMessage: "Report archived",
  },
];

function matchesQuery(report: AdminReportRow, query: string): boolean {
  if (!query) return true;
  return [report.title, report.reportCode, report.category, report.locationName].some((field) =>
    field.toLowerCase().includes(query)
  );
}

function ReportRow({
  report,
  busy,
  onAction,
}: {
  report: AdminReportRow;
  busy: boolean;
  onAction: RunAdminAction;
}): React.ReactElement {
  return (
    <tr>
      <th
        scope="row"
        className="py-2.5 pr-3 text-left font-mono font-medium text-violet-800 dark:text-violet-300"
      >
        {report.reportCode}
      </th>
      <td className="py-2.5 pr-3">
        <StatusBadge status={report.type} />
      </td>
      <td className="py-2.5 pr-3 font-medium">
        {report.title}
        <span className={cn("block text-[11px]", mutedTextClassName)}>
          {report.reporterName} ·{" "}
          <time dateTime={report.createdAt}>{formatDateTime(report.createdAt)}</time>
        </span>
      </td>
      <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">{report.locationName}</td>
      <td className="py-2.5 pr-3">
        <StatusBadge status={report.moderationStatus} />
      </td>
      <td className="py-2.5 text-right">
        <div className="inline-flex gap-1.5 whitespace-nowrap">
          {MODERATION_BUTTONS.map((button) => (
            <button
              key={button.status}
              type="button"
              disabled={busy || report.moderationStatus === button.status}
              aria-label={`${button.label} ${report.reportCode}`}
              onClick={() =>
                void onAction(
                  {
                    action: ADMIN_ACTIONS.MODERATE_REPORT,
                    reportType: report.type,
                    reportId: report.id,
                    moderationStatus: button.status,
                  },
                  `${button.successMessage} (${report.reportCode})`
                )
              }
              className={rowActionClassName(button.tone)}
            >
              {button.label}
            </button>
          ))}
        </div>
      </td>
    </tr>
  );
}

interface ReportsTableProps {
  reports: readonly AdminReportRow[];
  busy: boolean;
  onAction: RunAdminAction;
}

/** Searchable, paginated moderation table of all campus reports. */
export function ReportsTable({ reports, busy, onAction }: ReportsTableProps): React.ReactElement {
  const headingId = useId();
  const searchId = useId();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return reports.filter((r) => matchesQuery(r, query));
  }, [reports, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ADMIN_REPORTS_PAGE_SIZE));
  // Clamp after reloads/filtering shrink the list.
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (currentPage - 1) * ADMIN_REPORTS_PAGE_SIZE,
    currentPage * ADMIN_REPORTS_PAGE_SIZE
  );

  return (
    <GlassCard as="section" aria-labelledby={headingId} className="space-y-4 p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <h3 id={headingId} className={panelHeadingClassName}>
          All Campus Reports
        </h3>
        <div className="w-full space-y-1 sm:w-72">
          <label htmlFor={searchId} className={labelClassName}>
            Filter reports
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-600 dark:text-slate-400"
            />
            <input
              id={searchId}
              type="search"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Title, code, category or location"
              className={cn(fieldClassName, "pl-8")}
            />
          </div>
        </div>
      </div>

      <div
        role="region"
        aria-label="Campus reports table"
        tabIndex={0}
        className={cn("overflow-x-auto rounded-lg", focusRingClassName)}
      >
        <table className="w-full text-left text-xs">
          <caption className="sr-only">
            Campus reports, page {currentPage} of {totalPages}. Each row has moderation actions.
          </caption>
          <thead className={tableHeadClassName}>
            <tr>
              <th scope="col" className="py-2 pr-3">
                Code
              </th>
              <th scope="col" className="py-2 pr-3">
                Type
              </th>
              <th scope="col" className="py-2 pr-3">
                Title
              </th>
              <th scope="col" className="py-2 pr-3">
                Location
              </th>
              <th scope="col" className="py-2 pr-3">
                Moderation
              </th>
              <th scope="col" className="py-2 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className={tableBodyClassName}>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={6} className={cn("py-6 text-center", mutedTextClassName)}>
                  No reports match this filter.
                </td>
              </tr>
            ) : (
              pageRows.map((report) => (
                <ReportRow key={report.id} report={report} busy={busy} onAction={onAction} />
              ))
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        label="Reports pagination"
        page={currentPage}
        totalPages={totalPages}
        totalItems={filtered.length}
        itemNoun="reports"
        onPageChange={setPage}
      />
    </GlassCard>
  );
}
