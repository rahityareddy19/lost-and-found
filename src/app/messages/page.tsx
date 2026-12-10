"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Ban,
  Flag,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  ConfirmDialog,
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface ConversationItem {
  id: string;
  subject: string;
  isBlocked: boolean;
  blockReason: string | null;
  matchId: string | null;
  matchStatus: string | null;
  otherParticipant: {
    id: string;
    name: string;
    role: string;
  };
  lastMessage: { body: string; createdAt: string } | null;
  messages: Array<{
    id: string;
    senderId: string | null;
    body: string;
    isSystem: boolean;
    createdAt: string;
  }>;
}

const SUGGESTED_MESSAGES = [
  "Can we meet at the Main Campus Security Desk?",
  "I verified the item details—what time works for handover?",
  "Could you drop it at the Student Union Info Desk?",
];

function MessagesInner() {
  const searchParams = useSearchParams();
  const initialConv = searchParams.get("c");
  const { user, authLoading, toast } = useApp();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConv);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setConversations(d.conversations ?? []);
        setActiveId((prev) => prev || d.activeConversationId || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [authLoading, user, load]);

  async function sendMessage(text: string) {
    if (!activeId || !text.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, body: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: data.error || "Message blocked" });
        return;
      }
      if (data.warning) {
        toast({
          type: "warning",
          title: "Safety Reminder",
          description: data.warning,
        });
      }
      setDraft("");
      await load();
    } finally {
      setSending(false);
    }
  }

  async function handleSafetyAction(action: "BLOCK" | "REPORT") {
    if (!activeId) return;
    const res = await fetch(`/api/messages/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        reason: action === "BLOCK" ? "Blocked by participant" : "Safety report",
      }),
    });
    if (res.ok) {
      toast({
        type: action === "BLOCK" ? "warning" : "info",
        title:
          action === "BLOCK"
            ? "Conversation blocked"
            : "Reported to Campus Safety staff",
      });
      await load();
    }
  }

  if (authLoading || loading) {
    return <SkeletonCard />;
  }

  if (!user) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-7 w-7" />}
        title="Sign in for privacy-safe messaging"
        description="Coordinate safe handovers without revealing your personal email or phone number."
        action={
          <Link href="/auth/login">
            <GradientButton>Sign In / Demo Login</GradientButton>
          </Link>
        }
      />
    );
  }

  const active = conversations.find((c) => c.id === activeId) ?? conversations[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Privacy-Safe Messaging
          </h1>
          <p className="text-xs text-slate-400">
            Personal emails and phone numbers stay hidden by default. Trust &amp;
            Safety Agent monitors for unsafe requests.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300">
          <Lock className="h-3.5 w-3.5" /> Protected Relay Chat
        </span>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-7 w-7" />}
          title="No conversations yet"
          description="Open an item or AI match to start a privacy-safe thread with a finder or owner."
          action={
            <Link href="/matches">
              <GradientButton>Go to AI Match Center</GradientButton>
            </Link>
          }
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-stretch">
          {/* Conversation List */}
          <GlassCard className="lg:col-span-4 p-3 space-y-2 max-h-[600px] overflow-y-auto">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`w-full text-left rounded-2xl p-3 border transition cursor-pointer ${
                  active?.id === c.id
                    ? "border-violet-400/50 bg-violet-500/15"
                    : "border-transparent hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold truncate">
                    {c.otherParticipant.name}
                  </span>
                  {c.lastMessage && (
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {formatRelativeTime(c.lastMessage.createdAt)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-cyan-400 truncate">{c.subject}</p>
                {c.lastMessage && (
                  <p className="text-xs text-slate-400 truncate mt-1">
                    {c.lastMessage.body}
                  </p>
                )}
              </button>
            ))}
          </GlassCard>

          {/* Active Thread */}
          {active && (
            <GlassCard className="lg:col-span-8 p-4 sm:p-5 flex flex-col justify-between min-h-[520px] max-h-[640px]">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-base">
                      {active.otherParticipant.name}
                    </h2>
                    {active.matchStatus && (
                      <StatusBadge status={active.matchStatus} />
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{active.subject}</p>
                </div>
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    type="button"
                    onClick={() => handleSafetyAction("REPORT")}
                    className="text-xs py-1.5 px-2.5"
                  >
                    <Flag className="h-3.5 w-3.5 text-amber-400" /> Report
                  </SecondaryButton>
                  {!active.isBlocked && (
                    <SecondaryButton
                      type="button"
                      onClick={() => setBlockOpen(true)}
                      className="text-xs py-1.5 px-2.5 text-rose-400 border-rose-500/30"
                    >
                      <Ban className="h-3.5 w-3.5" /> Block
                    </SecondaryButton>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
                {active.messages.map((m) => {
                  if (m.isSystem) {
                    return (
                      <div
                        key={m.id}
                        className="mx-auto max-w-lg rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3.5 py-2 text-center text-[11px] text-cyan-200 flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>{m.body}</span>
                      </div>
                    );
                  }
                  const mine = m.senderId === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        mine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? "gradient-brand text-white rounded-br-sm"
                            : "bg-slate-200 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 rounded-bl-sm"
                        }`}
                      >
                        {m.body}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1">
                        {formatRelativeTime(m.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Composer */}
              {active.isBlocked ? (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-center text-xs text-rose-300">
                  This conversation has been blocked for safety.
                </div>
              ) : (
                <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_MESSAGES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDraft(s)}
                        className="rounded-full bg-white/[0.06] hover:bg-violet-500/20 border border-white/10 px-2.5 py-1 text-[11px] text-slate-300 cursor-pointer transition"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendMessage(draft);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a privacy-safe message..."
                      className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                    />
                    <GradientButton
                      type="submit"
                      disabled={sending || !draft.trim()}
                    >
                      <Send className="h-4 w-4" />
                      Send
                    </GradientButton>
                  </form>
                </div>
              )}
            </GlassCard>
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
          handleSafetyAction("BLOCK");
        }}
      />
    </div>
  );
}

export default function MessagesPage() {
  return (
    <AppShell>
      <Suspense fallback={<SkeletonCard />}>
        <MessagesInner />
      </Suspense>
    </AppShell>
  );
}
