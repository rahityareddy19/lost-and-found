"use client";

import type { ReactElement } from "react";
import { Ban, Flag } from "lucide-react";
import { GlassCard, SecondaryButton, StatusBadge } from "@/components/ui";
import { MessageComposer } from "@/components/messages/message-composer";
import { MessageThread } from "@/components/messages/message-thread";
import type { ConversationItem } from "@/components/messages/types";

interface ConversationPanelProps {
  conversation: ConversationItem;
  currentUserId: string;
  sending: boolean;
  sendError: string;
  /** Result of the last Report/Block action, announced politely. */
  safetyStatus: string;
  onSend: (text: string) => Promise<boolean>;
  onReport: () => void;
  onBlockRequest: () => void;
}

/** Active thread: header with safety actions, live message log and composer. */
export function ConversationPanel({
  conversation,
  currentUserId,
  sending,
  sendError,
  safetyStatus,
  onSend,
  onReport,
  onBlockRequest,
}: ConversationPanelProps): ReactElement {
  const name = conversation.otherParticipant.name;

  return (
    <GlassCard className="lg:col-span-8 p-4 sm:p-5 flex flex-col justify-between min-h-[520px] max-h-[640px]">
      <section aria-labelledby="active-conversation-title" className="flex flex-1 flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <h2 id="active-conversation-title" className="font-bold text-base">
                {name}
              </h2>
              {conversation.matchStatus && <StatusBadge status={conversation.matchStatus} />}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{conversation.subject}</p>
          </div>
          <div className="flex items-center gap-2">
            <SecondaryButton type="button" onClick={onReport} className="text-xs py-1.5 px-2.5">
              <Flag className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Report<span className="sr-only"> conversation with {name}</span>
            </SecondaryButton>
            <SecondaryButton
              type="button"
              aria-disabled={conversation.isBlocked || undefined}
              onClick={() => {
                if (!conversation.isBlocked) onBlockRequest();
              }}
              className="text-xs py-1.5 px-2.5 text-rose-700 dark:text-rose-300 border-rose-500/30 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              {conversation.isBlocked ? "Blocked" : "Block"}
              <span className="sr-only"> conversation with {name}</span>
            </SecondaryButton>
          </div>
        </div>

        <p role="status" className="sr-only">
          {safetyStatus}
        </p>

        <MessageThread
          key={conversation.id}
          messages={conversation.messages}
          currentUserId={currentUserId}
          participantName={name}
        />

        {conversation.isBlocked ? (
          <p className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-center text-xs text-rose-700 dark:text-rose-300">
            This conversation has been blocked for safety.
          </p>
        ) : (
          <MessageComposer
            key={conversation.id}
            sending={sending}
            error={sendError}
            onSend={onSend}
          />
        )}
      </section>
    </GlassCard>
  );
}
