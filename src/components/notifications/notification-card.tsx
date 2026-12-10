"use client";

import { useRef, type ReactElement } from "react";
import { Mail } from "lucide-react";
import { GlassCard, StatusBadge } from "@/components/ui";
import { ButtonLink } from "@/components/auth/button-link";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { NotificationRow } from "@/components/notifications/types";

/** Same-origin app path: starts with "/" but not "//" or "/\\" (protocol-relative). */
const INTERNAL_PATH = /^\/(?![/\\])/;

/** Only same-origin app paths are rendered as links (never other hosts or schemes). */
function isInternalPath(url: string | null): url is string {
  return url !== null && INTERNAL_PATH.test(url);
}

interface NotificationCardProps {
  notification: NotificationRow;
  /** Resolves `true` when the notification was marked as read. */
  onMarkRead: (id: string) => Promise<boolean>;
}

/**
 * One notification in the feed. Read state is conveyed in text (not only by
 * the pink accent) and focus returns to the card after "Mark read" removes
 * its button.
 */
export function NotificationCard({
  notification: n,
  onMarkRead,
}: NotificationCardProps): ReactElement {
  const cardRef = useRef<HTMLElement>(null);
  const titleId = `notification-${n.id}-title`;

  async function handleMarkRead(): Promise<void> {
    if (await onMarkRead(n.id)) cardRef.current?.focus();
  }

  return (
    <li>
      <article
        ref={cardRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        className="rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <GlassCard
          className={cn(
            "p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
            !n.isRead && "border-pink-500/40 bg-pink-500/[0.06]"
          )}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {!n.isRead && (
                <span className="h-2 w-2 rounded-full bg-pink-500" aria-hidden="true" />
              )}
              <StatusBadge status={n.type} />
              <time dateTime={n.createdAt} className="text-xs text-slate-600 dark:text-slate-400">
                {formatRelativeTime(n.createdAt)}
              </time>
              <span className="inline-flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400">
                <Mail className="h-3 w-3" aria-hidden="true" /> In-App + Simulated Email
              </span>
            </div>
            <h2 id={titleId} className="text-sm font-bold">
              {!n.isRead && <span className="sr-only">Unread: </span>}
              {n.title}
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-300">{n.message}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isInternalPath(n.linkUrl) && (
              <ButtonLink href={n.linkUrl} variant="secondary" className="text-xs py-1.5 px-3">
                Open<span className="sr-only">: {n.title}</span>
              </ButtonLink>
            )}
            {!n.isRead && (
              <button
                type="button"
                onClick={() => void handleMarkRead()}
                className="min-h-6 rounded-lg px-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                Mark read<span className="sr-only">: {n.title}</span>
              </button>
            )}
          </div>
        </GlassCard>
      </article>
    </li>
  );
}
