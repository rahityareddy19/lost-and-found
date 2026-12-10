"use client";

import { useCallback, useRef, useState, type ReactElement } from "react";
import { Bell, CheckCheck, Sparkles } from "lucide-react";
import { EmptyState, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { FormFeedback } from "@/components/auth/form-feedback";
import { LoadingState } from "@/components/auth/loading-state";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { useApiResource } from "@/components/auth/use-api-resource";
import { NotificationCard } from "@/components/notifications/notification-card";
import { NotificationFilters } from "@/components/notifications/notification-filters";
import type {
  MarkReadResponse,
  NotificationFilter,
  NotificationsResponse,
} from "@/components/notifications/types";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { NOTIFICATION_FILTER_ALL } from "@/lib/constants";

const MARK_ALL_DONE = "All notifications marked as read.";

/** Notifications Center: filterable feed with per-item and bulk "mark read". */
export function NotificationsView(): ReactElement {
  const { user, authLoading, refreshAuth, toast } = useApp();
  const [filterType, setFilterType] = useState<NotificationFilter>(NOTIFICATION_FILTER_ALL);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  const query = new URLSearchParams({ type: filterType, unread: String(unreadOnly) });
  const feed = useApiResource<NotificationsResponse>(
    !authLoading && user ? `/api/notifications?${query}` : null
  );
  const { setData } = feed;
  const notifications = feed.data?.notifications ?? [];
  const unreadCount = feed.data?.unreadCount ?? 0;

  const markRead = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await apiFetch<MarkReadResponse>("/api/notifications", { method: "PATCH", json: { id } });
        setData((prev) =>
          prev
            ? {
                notifications: prev.notifications?.map((n) =>
                  n.id === id ? { ...n, isRead: true } : n
                ),
                unreadCount: Math.max(0, (prev.unreadCount ?? 0) - 1),
              }
            : prev
        );
        setAnnouncement("Notification marked as read.");
        void refreshAuth();
        return true;
      } catch (err) {
        toast({ type: "error", title: getErrorMessage(err, "Could not mark notification read.") });
        return false;
      }
    },
    [refreshAuth, setData, toast]
  );

  async function markAllRead(): Promise<void> {
    try {
      const { updated } = await apiFetch<MarkReadResponse>("/api/notifications", {
        method: "PATCH",
        json: { markAll: true },
      });
      setData((prev) =>
        prev
          ? {
              notifications: prev.notifications?.map((n) => ({ ...n, isRead: true })),
              unreadCount: 0,
            }
          : prev
      );
      const done =
        typeof updated === "number"
          ? `${updated} notification${updated === 1 ? "" : "s"} marked as read.`
          : MARK_ALL_DONE;
      setAnnouncement(done);
      toast({ type: "success", title: done });
      // The button unmounts; keep keyboard focus in a predictable place.
      headingRef.current?.focus();
      void refreshAuth();
    } catch (err) {
      const message = getErrorMessage(err, "Could not mark notifications read.");
      setAnnouncement(message);
      toast({ type: "error", title: message });
    }
  }

  if (authLoading || feed.loading) {
    return <LoadingState label="Loading notifications…" cards={2} />;
  }

  if (!user) {
    return (
      <SignInRequired
        pageTitle="Notifications Center"
        icon={Bell}
        title="Sign in to view notifications"
        description="Receive instant match, verification, messaging, and recovery updates."
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5 focus:outline-none"
          >
            Notifications Center
            {unreadCount > 0 && (
              <span className="rounded-full bg-pink-600 px-2.5 py-0.5 text-xs font-bold text-white">
                {unreadCount} unread
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            In-app feed powered by Notification Agent (email &amp; push events simulated locally in
            Demo Mode).
          </p>
        </div>
        {unreadCount > 0 && (
          <SecondaryButton type="button" onClick={() => void markAllRead()} className="text-xs">
            <CheckCheck
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            Mark All Read
          </SecondaryButton>
        )}
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      <NotificationFilters
        type={filterType}
        onTypeChange={setFilterType}
        unreadOnly={unreadOnly}
        onUnreadOnlyChange={setUnreadOnly}
      />

      <FormFeedback message={feed.error} />
      {feed.error && (
        <SecondaryButton type="button" onClick={feed.reload}>
          Try again
        </SecondaryButton>
      )}

      {notifications.length === 0 && !feed.error ? (
        <EmptyState
          icon={<Sparkles className="h-7 w-7" aria-hidden="true" />}
          title="You're all caught up"
          description="No notifications match this filter right now."
        />
      ) : (
        <ul
          aria-label="Notifications"
          aria-busy={feed.refreshing || undefined}
          className="space-y-3"
        >
          {notifications.map((n) => (
            <NotificationCard key={n.id} notification={n} onMarkRead={markRead} />
          ))}
        </ul>
      )}
    </div>
  );
}
