import { Suspense, type ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { GlassCard } from "@/components/ui";
import { LoadingState } from "@/components/auth/loading-state";
import { pageMetadata } from "@/components/auth/page-metadata";
import { VerifyEmailView } from "@/components/auth/verify-email-view";

export const metadata = pageMetadata("Verify your email");

/** Campus email verification page (reads `?token=` from the emailed link). */
export default function VerifyEmailPage(): ReactElement {
  return (
    <AppShell showSidebar={false}>
      <div className="max-w-md mx-auto py-8">
        <GlassCard className="p-6 sm:p-8">
          <Suspense fallback={<LoadingState label="Loading email verification…" />}>
            <VerifyEmailView />
          </Suspense>
        </GlassCard>
      </div>
    </AppShell>
  );
}
