"use client";

import React, { useId } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import {
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  StatusBadge,
} from "@/components/ui";
import { FLAG_STATUS } from "@/lib/constants";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { AdminFlag } from "@/types/admin";
import { mutedTextClassName } from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface FlagsTabProps {
  flags: readonly AdminFlag[];
  busy: boolean;
  onAction: RunAdminAction;
}

function FlagCard({
  flag,
  busy,
  onAction,
}: {
  flag: AdminFlag;
  busy: boolean;
  onAction: RunAdminAction;
}): React.ReactElement {
  const headingId = useId();
  const targetLabel = flag.target ? `${flag.target.title} (${flag.target.reportCode})` : "a report";
  const resolve = (
    flagStatus: typeof FLAG_STATUS.DISMISSED | typeof FLAG_STATUS.ACTION_TAKEN,
    message: string
  ): void => {
    void onAction({ action: ADMIN_ACTIONS.RESOLVE_FLAG, flagId: flag.id, flagStatus }, message);
  };

  return (
    <GlassCard
      as="li"
      aria-labelledby={headingId}
      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <ShieldAlert aria-hidden="true" className="h-4 w-4 text-rose-700 dark:text-rose-400" />
          <h3 id={headingId} className="text-sm font-bold">
            {flag.reason}
          </h3>
          <StatusBadge status={flag.status} />
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-300">
          Target: {targetLabel} · Reported by {flag.reporterName} (
          <time dateTime={flag.createdAt}>{formatRelativeTime(flag.createdAt)}</time>)
        </p>
        {flag.details && <p className={cn("text-xs", mutedTextClassName)}>{flag.details}</p>}
      </div>
      {flag.status === FLAG_STATUS.OPEN && (
        <div className="flex shrink-0 gap-2">
          <SecondaryButton
            disabled={busy}
            aria-label={`Dismiss flag "${flag.reason}" on ${targetLabel}`}
            onClick={() => resolve(FLAG_STATUS.DISMISSED, "Flag dismissed")}
            className="min-h-8 px-3 py-1.5 text-xs"
          >
            Dismiss
          </SecondaryButton>
          <GradientButton
            disabled={busy}
            aria-label={`Mark resolved: flag "${flag.reason}" on ${targetLabel}`}
            onClick={() => resolve(FLAG_STATUS.ACTION_TAKEN, "Safety action logged")}
            className="min-h-8 px-3 py-1.5 text-xs"
          >
            Mark Resolved
          </GradientButton>
        </div>
      )}
    </GlassCard>
  );
}

/** Community safety flags raised against reports. */
export function FlagsTab({ flags, busy, onAction }: FlagsTabProps): React.ReactElement {
  if (flags.length === 0) {
    return (
      <EmptyState
        headingLevel={3}
        icon={<ShieldCheck className="h-6 w-6" />}
        title="No safety flags"
        description="Reports flagged by the community or the Safety Agent appear here for review."
      />
    );
  }
  return (
    <ul className="space-y-3" aria-label="Safety flags">
      {flags.map((flag) => (
        <FlagCard key={flag.id} flag={flag} busy={busy} onAction={onAction} />
      ))}
    </ul>
  );
}
