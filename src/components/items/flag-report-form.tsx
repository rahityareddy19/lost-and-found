"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import type { FlagResponse, ReportDetailItemDto } from "@/types/api";

export const FLAG_REASONS = [
  "Inaccurate item details",
  "Duplicate submission",
  "Exposed sensitive private info",
  "Suspicious or spam activity",
] as const;
type FlagReason = (typeof FLAG_REASONS)[number];

/** Mirrors `flagReportSchema.details` max length in `src/lib/validation.ts`. */
const FLAG_DETAILS_MAX_LENGTH = 500;
const LOGIN_PATH = "/auth/login";

const FIELD_CLASS =
  "w-full rounded-xl bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-white/15 px-3 py-2 text-xs";

/**
 * Lets a signed-in user flag a report for Trust & Safety review. Fields are
 * explicitly labelled; submission errors are announced inline and success is
 * reported to the parent (which owns the persistent status region).
 */
export function FlagReportForm({
  item,
  onSubmitted,
  onCancel,
}: {
  item: Pick<ReportDetailItemDto, "id" | "type">;
  onSubmitted: (message: string) => void;
  onCancel: () => void;
}): React.ReactElement {
  const router = useRouter();
  const { user, toast } = useApp();
  const baseId = useId();
  const [reason, setReason] = useState<FlagReason>(FLAG_REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headingId = `${baseId}-heading`;
  const reasonId = `${baseId}-reason`;
  const detailsId = `${baseId}-details`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!user) {
      toast({ type: "info", title: "Sign in to flag a report" });
      router.push(LOGIN_PATH);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch<FlagResponse>("/api/flags", {
        method: "POST",
        json: {
          reportType: item.type,
          reportId: item.id,
          reason,
          details: details.trim() || undefined,
        },
      });
      onSubmitted(
        "Report flagged for campus staff review. Trust & Safety Agent logged your feedback."
      );
    } catch (err) {
      setError(getErrorMessage(err, "Could not submit flag."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3"
    >
      <h3 id={headingId} className="text-xs font-bold text-rose-800 dark:text-rose-300">
        Flag Report for Campus Staff Review
      </h3>

      <div className="space-y-1">
        <label htmlFor={reasonId} className="block text-xs font-semibold">
          Reason
        </label>
        <select
          id={reasonId}
          value={reason}
          onChange={(event) => setReason(event.target.value as FlagReason)}
          className={FIELD_CLASS}
        >
          {FLAG_REASONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor={detailsId} className="block text-xs font-semibold">
          Additional context for staff (optional)
        </label>
        <textarea
          id={detailsId}
          rows={2}
          value={details}
          maxLength={FLAG_DETAILS_MAX_LENGTH}
          onChange={(event) => setDetails(event.target.value)}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          className={FIELD_CLASS}
        />
        <p id={hintId} className="text-xs text-slate-600 dark:text-slate-400">
          Up to {FLAG_DETAILS_MAX_LENGTH} characters. Please don&apos;t include personal contact
          details.
        </p>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-semibold text-rose-800 dark:text-rose-300"
        >
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <SecondaryButton type="button" onClick={onCancel} className="text-xs py-1.5 px-3">
          Cancel
        </SecondaryButton>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-rose-700 hover:bg-rose-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
        >
          {submitting ? "Submitting…" : "Submit Flag"}
        </button>
      </div>
    </form>
  );
}
