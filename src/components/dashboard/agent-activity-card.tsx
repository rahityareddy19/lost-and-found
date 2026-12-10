import React from "react";
import { Bot } from "lucide-react";
import { GlassCard } from "@/components/ui";
import { AgentLogList } from "@/components/items/agent-log-list";
import type { AgentLogDto } from "@/types/api";

/**
 * Recent AI-agent activity. The list scrolls independently, so the scroll
 * container is a labelled, keyboard-focusable region (WCAG 2.1.1).
 */
export function AgentActivityCard({ entries }: { entries: AgentLogDto[] }): React.ReactElement {
  return (
    <GlassCard className="space-y-4 border-violet-500/25">
      <h2 id="agent-activity-heading" className="text-lg font-bold flex items-center gap-2">
        <Bot aria-hidden="true" className="h-5 w-5 text-violet-600 dark:text-violet-400" />
        AI Agent Activity
      </h2>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Real-time log of Intake, Image, Matching, Verification, Notification, and Safety agents.
      </p>
      <div
        role="region"
        aria-labelledby="agent-activity-heading"
        tabIndex={0}
        className="max-h-[460px] overflow-y-auto pr-1 rounded-lg focus-visible:outline-2 focus-visible:outline-violet-500"
      >
        <AgentLogList
          entries={entries}
          fallbackAgent="AGENT"
          emptyText="No agent activity recorded yet."
        />
      </div>
    </GlassCard>
  );
}
