import { Suspense, type ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { LoadingState } from "@/components/auth/loading-state";
import { pageMetadata } from "@/components/auth/page-metadata";
import { MessagesView } from "@/components/messages/messages-view";

export const metadata = pageMetadata("Messages");

/** Privacy-safe messaging page (`?c=<conversationId>` selects a thread). */
export default function MessagesPage(): ReactElement {
  return (
    <AppShell>
      <Suspense fallback={<LoadingState label="Loading conversations…" />}>
        <MessagesView />
      </Suspense>
    </AppShell>
  );
}
