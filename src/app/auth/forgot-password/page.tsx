import { Suspense, type ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { GlassCard } from "@/components/ui";
import { ForgotPasswordView } from "@/components/auth/forgot-password-view";
import { LoadingState } from "@/components/auth/loading-state";
import { pageMetadata } from "@/components/auth/page-metadata";

export const metadata = pageMetadata("Reset password");

/** Password reset page (request link → set new password). */
export default function ForgotPasswordPage(): ReactElement {
  return (
    <AppShell showSidebar={false}>
      <div className="max-w-md mx-auto py-8">
        <GlassCard className="p-6 sm:p-8">
          <Suspense fallback={<LoadingState label="Loading password reset…" />}>
            <ForgotPasswordView />
          </Suspense>
        </GlassCard>
      </div>
    </AppShell>
  );
}
