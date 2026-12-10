"use client";

import { useState, type ReactElement } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, MessageSquare } from "lucide-react";
import { ConfirmDialog, EmptyState, GlassCard, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { LoadingState } from "@/components/auth/loading-state";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { useApiResource } from "@/components/auth/use-api-resource";
import { ConversationList } from "@/components/messages/conversation-list";
import { ConversationPanel } from "@/components/messages/conversation-panel";
import type { MessagesResponse, SendMessageResponse } from "@/components/messages/types";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { CONVERSATION_ACTION, type ConversationAction } from "@/lib/constants";

const SAFETY_RESULT: Record<ConversationAction, { reason: string; done: string }> = {
  BLOCK: {
    reason: "Blocked by participant",
    done: "Conversation blocked. No further messages can be sent in this thread.",
  },
  REPORT: {
    reason: "Safety report",
    done: "Reported to Campus Safety staff for review.",
  },
};

/** Privacy-safe relay chat between item owners and finders. */
export function MessagesView(): ReactElement {
  const selectedId = useSearchParams().get("c");
  const { user, authLoading, toast } = useApp();
  const inbox = useApiResource<MessagesResponse>(!authLoading && user ? "/api/messages" : null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [safetyStatus, setSafetyStatus] = useState("");
  const [blockOpen, setBlockOpen] = useState(false);

  const conversations = inbox.data?.conversations ?? [];
  const active =
    conversations.find((c) => c.id === selectedId) ??
    conversations.find((c) => c.id === inbox.data?.activeConversationId) ??
    conversations[0];

  function selectConversation(id: string): void {
    // Shallow URL update keeps `?c=` shareable without a server round trip.
    window.history.replaceState(null, "", `/messages?c=${encodeURIComponent(id)}`);
    setSendError("");
    setSafetyStatus("");
  }

  async function sendMessage(text: string): Promise<boolean> {
    if (!active) return false;
    setSending(true);
    setSendError("");
    try {
      const data = await apiFetch<SendMessageResponse>("/api/messages", {
        method: "POST",
        json: { conversationId: active.id, body: text },
      });
      if (data.warning) {
        toast({ type: "warning", title: "Safety Reminder", description: data.warning });
      }
      inbox.reload();
      return true;
    } catch (err) {
      setSendError(getErrorMessage(err, "Message could not be sent."));
      return false;
    } finally {
      setSending(false);
    }
  }

  async function runSafetyAction(action: ConversationAction): Promise<void> {
    if (!active) return;
    try {
      await apiFetch(`/api/messages/${encodeURIComponent(active.id)}`, {
        method: "PATCH",
        json: { action, reason: SAFETY_RESULT[action].reason },
      });
      const done = SAFETY_RESULT[action].done;
      setSafetyStatus(done);
      toast({ type: action === CONVERSATION_ACTION.BLOCK ? "warning" : "info", title: done });
      inbox.reload();
    } catch (err) {
      const message = getErrorMessage(err, "Safety action failed. Please try again.");
      setSafetyStatus(message);
      toast({ type: "error", title: message });
    }
  }

  if (authLoading || inbox.loading) {
    return <LoadingState label="Loading conversations…" />;
  }

  if (!user) {
    return (
      <SignInRequired
        pageTitle="Privacy-Safe Messaging"
        icon={MessageSquare}
        title="Sign in for privacy-safe messaging"
        description="Coordinate safe handovers without revealing your personal email or phone number."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Privacy-Safe Messaging</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Personal emails and phone numbers stay hidden by default. Trust &amp; Safety Agent
            monitors for unsafe requests.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Protected Relay Chat
        </span>
      </div>

      <FormFeedback message={inbox.error} />
      {inbox.error && (
        <SecondaryButton type="button" onClick={inbox.reload}>
          Try again
        </SecondaryButton>
      )}

      {conversations.length === 0 ? (
        !inbox.error && (
          <EmptyState
            icon={<MessageSquare className="h-7 w-7" aria-hidden="true" />}
            title="No conversations yet"
            description="Open an item or AI match to start a privacy-safe thread with a finder or owner."
            action={<ButtonLink href="/matches">Go to AI Match Center</ButtonLink>}
          />
        )
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-stretch">
          <GlassCard className="lg:col-span-4 p-3 max-h-[600px] overflow-y-auto">
            <ConversationList
              conversations={conversations}
              activeId={active?.id ?? null}
              currentUserId={user.id}
              onSelect={selectConversation}
            />
          </GlassCard>

          {active && (
            <ConversationPanel
              conversation={active}
              currentUserId={user.id}
              sending={sending}
              sendError={sendError}
              safetyStatus={safetyStatus}
              onSend={sendMessage}
              onReport={() => void runSafetyAction(CONVERSATION_ACTION.REPORT)}
              onBlockRequest={() => setBlockOpen(true)}
            />
          )}
        </div>
      )}

      <ConfirmDialog
        open={blockOpen}
        title="Block this conversation?"
        description="Neither party will be able to send further messages in this thread, and you can escalate to Campus Safety."
        confirmLabel="Block Conversation"
        destructive
        onCancel={() => setBlockOpen(false)}
        onConfirm={() => {
          setBlockOpen(false);
          void runSafetyAction(CONVERSATION_ACTION.BLOCK);
        }}
      />
    </div>
  );
}
