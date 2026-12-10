import { NOTIFICATION_FILTER_ALL, NOTIFICATION_TYPE } from "@/lib/constants";

/** Notification row as returned by `GET /api/notifications`. */
export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  channel: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications?: NotificationRow[];
  unreadCount?: number;
}

/** `PATCH /api/notifications` result: how many notifications changed. */
export interface MarkReadResponse {
  ok: boolean;
  updated?: number;
}

/** Type filters offered in the Notifications Center (`ALL` = no filter). */
export const NOTIFICATION_FILTERS = [
  { value: NOTIFICATION_FILTER_ALL, label: "All" },
  { value: NOTIFICATION_TYPE.POTENTIAL_MATCH, label: "Matches" },
  { value: NOTIFICATION_TYPE.VERIFICATION_RESULT, label: "Verification" },
  { value: NOTIFICATION_TYPE.MESSAGE, label: "Messages" },
  { value: NOTIFICATION_TYPE.RECOVERY_UPDATE, label: "Recovery" },
  { value: NOTIFICATION_TYPE.ADMIN_REVIEW, label: "Staff Review" },
] as const;

export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number]["value"];
