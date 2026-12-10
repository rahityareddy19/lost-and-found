"use client";

import { useEffect, useRef, type ReactElement } from "react";
import { ShieldCheck } from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ChatMessage } from "@/components/messages/types";

interface MessageThreadProps {
  messages: ChatMessage[];
  currentUserId: string;
  participantName: string;
}

/**
 * Chat transcript as an ARIA live log: new messages are announced politely,
 * the region is keyboard-scrollable, and it stays pinned to the newest
 * message. Remount it (via `key`) when switching conversations so the
 * existing history is not re-announced.
 */
export function MessageThread({
  messages,
  currentUserId,
  participantName,
}: MessageThreadProps): ReactElement {
  const logRef = useRef<HTMLDivElement>(null);
  const newestId = messages.length > 0 ? messages[messages.length - 1].id : null;

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [newestId]);

  return (
    <div
      ref={logRef}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label={`Messages with ${participantName}`}
      tabIndex={0}
      className="flex-1 overflow-y-auto py-4 space-y-3 pr-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      {messages.length === 0 && (
        <p className="text-center text-xs text-slate-600 dark:text-slate-400">
          No messages yet. Start by suggesting a Campus Safe Hub for the handover.
        </p>
      )}
      {messages.map((m) => {
        if (m.isSystem) {
          return (
            <p
              key={m.id}
              className="mx-auto max-w-lg rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3.5 py-2 text-center text-xs text-cyan-800 dark:text-cyan-200 flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="sr-only">Safety notice: </span>
                {m.body}
              </span>
            </p>
          );
        }
        const mine = m.senderId === currentUserId;
        return (
          <div key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
            <p
              className={cn(
                "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words",
                mine
                  ? "bg-linear-to-br from-violet-600 to-pink-700 text-white rounded-br-sm"
                  : "bg-slate-200 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 rounded-bl-sm"
              )}
            >
              <span className="sr-only">{mine ? "You" : participantName}: </span>
              {m.body}
            </p>
            <time
              dateTime={m.createdAt}
              className="text-xs text-slate-600 dark:text-slate-400 mt-1 px-1"
            >
              {formatRelativeTime(m.createdAt)}
            </time>
          </div>
        );
      })}
    </div>
  );
}
