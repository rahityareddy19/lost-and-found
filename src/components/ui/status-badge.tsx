import type React from "react";
import { cn } from "@/lib/utils";

type StatusTone = "danger" | "info" | "success" | "progress" | "warning" | "neutral";

/** Known statuses and the tone each one renders with. */
const STATUS_TONES = {
  LOST: "danger",
  OPEN: "danger",
  CRITICAL: "danger",
  NOT_VERIFIED: "danger",
  REJECTED: "danger",
  FOUND: "info",
  INFO: "info",
  STRONG: "info",
  CYAN: "info",
  VERIFIED: "success",
  RESOLVED: "success",
  RECOVERED: "success",
  ITEM_RETURNED: "success",
  CASE_CLOSED: "success",
  APPROVED: "success",
  MATCHED: "progress",
  CONFIRMED: "progress",
  VERIFYING: "progress",
  HANDOVER_ARRANGED: "progress",
  OWNERSHIP_VERIFIED: "progress",
  POSSIBLE: "warning",
  PENDING: "warning",
  MANUAL_REVIEW: "warning",
  NEEDS_MANUAL_REVIEW: "warning",
  VERIFICATION_PENDING: "warning",
} as const satisfies Record<string, StatusTone>;

export type KnownStatus = keyof typeof STATUS_TONES;

/** Accepts any known status (autocompleted) while still allowing other strings. */
export type BadgeStatus = KnownStatus | Lowercase<KnownStatus> | (string & {});

// Light-mode text uses -800 shades (>= 6:1 on the tinted pill); dark mode -300.
const TONE_CLASSES: Record<StatusTone, string> = {
  danger: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
  info: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/30",
  success: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  progress: "bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30",
  warning: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  neutral: "bg-slate-500/15 text-slate-800 dark:text-slate-300 border-slate-500/30",
};

function toneFor(status: string): StatusTone {
  const key = status.toUpperCase();
  return Object.hasOwn(STATUS_TONES, key) ? STATUS_TONES[key as KnownStatus] : "neutral";
}

export interface StatusBadgeProps {
  status: BadgeStatus;
  className?: string;
}

/**
 * Colour-coded status pill. The colour is supplementary: the status is always
 * spelled out as text, rendered lowercase in the DOM (so screen readers say
 * words, not letters) and uppercased visually with CSS.
 */
export function StatusBadge({ status, className }: StatusBadgeProps): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide",
        TONE_CLASSES[toneFor(status)],
        className
      )}
    >
      {status.replace(/_/g, " ").toLowerCase()}
    </span>
  );
}
