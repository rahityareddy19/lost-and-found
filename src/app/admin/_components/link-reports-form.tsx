"use client";

import React, { useId, useState } from "react";
import { Link2 } from "lucide-react";
import { GlassCard, GradientButton } from "@/components/ui";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import type { AdminReportRow } from "@/types/admin";
import { fieldClassName, labelClassName, panelHeadingClassName } from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface LinkReportsFormProps {
  lostReports: readonly AdminReportRow[];
  foundReports: readonly AdminReportRow[];
  busy: boolean;
  onAction: RunAdminAction;
}

function ReportSelect({
  id,
  label,
  placeholder,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  options: readonly AdminReportRow[];
  onChange: (value: string) => void;
}): React.ReactElement {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={fieldClassName}
      >
        <option value="">{placeholder}</option>
        {options.map((r) => (
          <option key={r.id} value={r.id}>
            {r.reportCode} — {r.title}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Lets staff manually pair a lost report with a found report and alert the owner. */
export function LinkReportsForm({
  lostReports,
  foundReports,
  busy,
  onAction,
}: LinkReportsFormProps): React.ReactElement {
  const headingId = useId();
  const lostId = useId();
  const foundId = useId();
  const [lostReportId, setLostReportId] = useState("");
  const [foundReportId, setFoundReportId] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!lostReportId || !foundReportId) return;
    const ok = await onAction(
      { action: ADMIN_ACTIONS.MANUAL_MATCH, lostReportId, foundReportId },
      "Reports linked manually and owner notified!"
    );
    if (ok) {
      setLostReportId("");
      setFoundReportId("");
    }
  };

  return (
    <GlassCard as="section" aria-labelledby={headingId} className="space-y-3 p-5">
      <h3 id={headingId} className={panelHeadingClassName}>
        <Link2 aria-hidden="true" className="h-4 w-4 text-cyan-700 dark:text-cyan-400" />
        Manually Connect a Lost &amp; Found Report
      </h3>
      <form onSubmit={handleSubmit} className="grid items-end gap-3 md:grid-cols-3">
        <ReportSelect
          id={lostId}
          label="Lost report"
          placeholder="Select lost report…"
          value={lostReportId}
          options={lostReports}
          onChange={setLostReportId}
        />
        <ReportSelect
          id={foundId}
          label="Found report"
          placeholder="Select found report…"
          value={foundReportId}
          options={foundReports}
          onChange={setFoundReportId}
        />
        <GradientButton
          type="submit"
          disabled={busy || !lostReportId || !foundReportId}
          className="min-h-9 text-xs"
        >
          Link Reports &amp; Alert Owner
        </GradientButton>
      </form>
    </GlassCard>
  );
}
