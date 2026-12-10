"use client";

import type { ReactElement } from "react";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ConversationItem } from "@/components/messages/types";

interface ConversationListProps {
  conversations: ConversationItem[];
  activeId: string | null;
  currentUserId: string;
  onSelect: (id: string) => void;
}

/**
 * Conversation switcher. The selected thread is exposed with
 * `aria-current`, and who sent the latest message is written out in text.
 */
export function ConversationList({
  conversations,
  activeId,
  currentUserId,
  onSelect,
}: ConversationListProps): ReactElement {
  return (
    <nav aria-label="Conversations">
      <ul className="space-y-2">
        {conversations.map((c) => {
          const selected = c.id === activeId;
          const last = c.lastMessage;
          const lastPrefix =
            last && !last.isSystem && last.senderId === currentUserId ? "You: " : "";
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => onSelect(c.id)}
                className={cn(
                  "w-full text-left rounded-2xl p-3 border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
                  selected
                    ? "border-violet-500/60 bg-violet-500/15"
                    : "border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04]"
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold truncate">{c.otherParticipant.name}</span>
                  {last && (
                    <time
                      dateTime={last.createdAt}
                      className="text-xs text-slate-600 dark:text-slate-400 shrink-0"
                    >
                      {formatRelativeTime(last.createdAt)}
                    </time>
                  )}
                </span>
                <span className="block text-xs text-cyan-700 dark:text-cyan-400 truncate">
                  {c.subject}
                  {c.isBlocked && " · Blocked"}
                </span>
                {last && (
                  <span className="block text-xs text-slate-600 dark:text-slate-400 truncate mt-1">
                    {lastPrefix}
                    {last.body}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
