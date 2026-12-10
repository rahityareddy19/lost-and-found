import React, { useId } from "react";
import { GlassCard, focusRingClassName } from "@/components/ui";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { AdminAuditLog } from "@/types/admin";
import { mutedTextClassName, panelHeadingClassName } from "./admin-styles";

/** Most recent system, agent and staff events (newest first). */
export function AuditTab({ logs }: { logs: readonly AdminAuditLog[] }): React.ReactElement {
  const headingId = useId();
  return (
    <GlassCard as="section" aria-labelledby={headingId} className="space-y-3 p-5">
      <h3 id={headingId} className={panelHeadingClassName}>
        System &amp; Agentic Workflow Audit Trail
      </h3>
      {logs.length === 0 ? (
        <p className={cn("text-xs", mutedTextClassName)}>No audit events recorded yet.</p>
      ) : (
        <ol
          aria-labelledby={headingId}
          tabIndex={0}
          className={cn("max-h-[500px] space-y-2 overflow-y-auto rounded-lg", focusRingClassName)}
        >
          {logs.map((log) => (
            <li
              key={log.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-900/[0.03] p-3 text-xs sm:flex-row sm:items-center dark:border-white/10 dark:bg-white/[0.03]"
            >
              <p>
                <span className="mr-2 font-bold text-cyan-800 dark:text-cyan-400">
                  [{log.agentName || "SYSTEM"}]
                </span>
                <span className="text-slate-800 dark:text-slate-200">{log.summary}</span>
              </p>
              <time
                dateTime={log.createdAt}
                className={cn("shrink-0 text-[11px]", mutedTextClassName)}
              >
                {formatRelativeTime(log.createdAt)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </GlassCard>
  );
}
