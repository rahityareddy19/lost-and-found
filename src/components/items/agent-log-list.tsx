import React from "react";
import type { AgentLogDto } from "@/types/api";
import { formatRelativeTime } from "@/lib/utils";
import { formatAgentName } from "./item-media";

/**
 * Chronological list of AI-agent / audit-log entries rendered as an ordered
 * list with machine-readable `<time>` elements.
 */
export function AgentLogList({
  entries,
  emptyText,
  fallbackAgent = "SYSTEM",
}: {
  entries: AgentLogDto[];
  emptyText: string;
  /** Label used when an entry has no agent name (e.g. a direct user action). */
  fallbackAgent?: string;
}): React.ReactElement {
  if (entries.length === 0) {
    return <p className="text-xs text-slate-600 dark:text-slate-400">{emptyText}</p>;
  }

  return (
    <ol className="space-y-3">
      {entries.map((entry) => (
        <li key={entry.id} className="relative pl-4 border-l-2 border-violet-500/40 space-y-0.5">
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-cyan-400"
          />
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-cyan-700 dark:text-cyan-300">
              {formatAgentName(entry.agentName, fallbackAgent)}
            </span>
            <time dateTime={entry.createdAt} className="text-slate-600 dark:text-slate-400">
              {formatRelativeTime(entry.createdAt)}
            </time>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {entry.summary}
          </p>
        </li>
      ))}
    </ol>
  );
}
