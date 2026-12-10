import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { pageMetadata } from "@/components/auth/page-metadata";

export const metadata = pageMetadata("Notifications");

/** Notifications Center page. */
export default function NotificationsPage(): ReactElement {
  return (
    <AppShell>
      <NotificationsView />
    </AppShell>
  );
}
