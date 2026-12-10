import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { LoginView } from "@/components/auth/login-view";
import { pageMetadata } from "@/components/auth/page-metadata";

export const metadata = pageMetadata(
  "Sign in",
  "Sign in to report, match and recover campus items."
);

/** Sign-in page. */
export default function LoginPage(): ReactElement {
  return (
    <AppShell showSidebar={false}>
      <LoginView />
    </AppShell>
  );
}
