import React from "react";
import type { TooltipContentProps } from "recharts";

/**
 * Theme-aware tooltip body for the admin charts (Tailwind classes instead of
 * hard-coded dark inline styles, so it is legible in light and dark mode).
 */
export function ChartTooltip({
  active,
  payload,
  label,
}: Partial<TooltipContentProps<number, string>>): React.ReactElement | null {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-lg dark:border-white/15 dark:bg-slate-900 dark:text-slate-100">
      <p className="mb-1 font-semibold">{label}</p>
      <ul className="space-y-0.5">
        {payload.map((entry) => (
          <li key={String(entry.dataKey ?? entry.name)} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span>
              {entry.name}: <strong className="tabular-nums">{entry.value}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
