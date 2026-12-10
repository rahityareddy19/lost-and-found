import { focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * Class names shared by the admin console. Text colours pair a darker light-
 * mode shade with a lighter dark-mode shade so both themes meet WCAG AA.
 */

/** Text inputs and selects (>= 36px tall, visible border in both themes). */
export const fieldClassName = cn(
  "min-h-9 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900",
  "dark:border-white/15 dark:bg-slate-950/70 dark:text-slate-100",
  focusRingClassName
);

/** Visible form labels. */
export const labelClassName = "block text-xs font-semibold text-slate-700 dark:text-slate-300";

/** Secondary/muted copy. */
export const mutedTextClassName = "text-slate-600 dark:text-slate-400";

/** Table header row. */
export const tableHeadClassName =
  "border-b border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-400";

/** Table body dividers. */
export const tableBodyClassName = "divide-y divide-slate-200 dark:divide-white/10";

/** Card section headings inside a tab panel (h3). */
export const panelHeadingClassName = "flex items-center gap-2 text-sm font-bold";

/** Colour intent of a row action. */
export type ActionTone = "success" | "warning" | "neutral" | "danger";

const ACTION_TONES: Record<ActionTone, string> = {
  success: "bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300",
  warning: "bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-300",
  neutral: "bg-slate-500/15 text-slate-800 hover:bg-slate-500/25 dark:text-slate-200",
  danger: "bg-rose-500/15 text-rose-800 hover:bg-rose-500/25 dark:text-rose-300",
};

/** Compact row-action button: >= 32px target (WCAG 2.5.8 needs 24px). */
export function rowActionClassName(tone: ActionTone, className?: string): string {
  return cn(
    "inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2.5 py-1 text-xs font-semibold transition",
    "disabled:cursor-not-allowed disabled:opacity-50",
    ACTION_TONES[tone],
    focusRingClassName,
    className
  );
}
