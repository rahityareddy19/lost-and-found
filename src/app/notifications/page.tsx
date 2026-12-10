"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Mail, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  channel: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { user, authLoading, refreshAuth, toast } = useApp();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterType, setFilterType] = useState("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/notifications?type=${filterType}&unread=${unreadOnly}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const d = await res.json();
        setNotifications(d.notifications ?? []);
        setUnreadCount(d.unreadCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [filterType, unreadOnly]);

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [authLoading, user, load]);

  async function markRead(id?: string, markAll = false) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, markAll }),
    });
    await load();
    await refreshAuth();
    if (markAll) {
      toast({ type: "success", title: "All notifications marked as read" });
    }
  }

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <EmptyState
          icon={<Bell className="h-7 w-7" />}
          title="Sign in to view notifications"
          description="Receive instant match, verification, messaging, and recovery updates."
          action={
            <Link href="/auth/login">
              <GradientButton>Sign In / Demo Login</GradientButton>
            </Link>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
              Notifications Center
              {unreadCount > 0 && (
                <span className="rounded-full bg-pink-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  {unreadCount} unread
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              In-app feed powered by Notification Agent (email &amp; push
              events simulated locally in Demo Mode).
            </p>
          </div>
          {unreadCount > 0 && (
            <SecondaryButton onClick={() => markRead(undefined, true)} className="text-xs">
              <CheckCheck className="h-4 w-4 text-emerald-400" />
              Mark All Read
            </SecondaryButton>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              ["ALL", "All"],
              ["POTENTIAL_MATCH", "Matches"],
              ["VERIFICATION_RESULT", "Verification"],
              ["MESSAGE", "Messages"],
              ["RECOVERY_UPDATE", "Recovery"],
              ["ADMIN_REVIEW", "Staff Review"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterType(val)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                  filterType === val
                    ? "gradient-brand text-white"
                    : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="accent-pink-500"
            />
            Unread only
          </label>
        </div>

        {notifications.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-7 w-7" />}
            title="You're all caught up"
            description="No notifications match this filter right now."
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <GlassCard
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.isRead ? "border-pink-500/40 bg-pink-500/[0.06]" : "opacity-85"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-pink-400" />
                    )}
                    <StatusBadge status={n.type} />
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-cyan-400">
                      <Mail className="h-3 w-3" /> In-App + Simulated Email
                    </span>
                  </div>
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="text-xs text-slate-300">{n.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.linkUrl && (
                    <Link href={n.linkUrl}>
                      <SecondaryButton className="text-xs py-1.5 px-3">
                        Open
                      </SecondaryButton>
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id, false)}
                      className="text-xs font-semibold text-violet-400 hover:underline px-2 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
