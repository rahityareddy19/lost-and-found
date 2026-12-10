import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { pageMetadata } from "@/components/auth/page-metadata";
import { RecoveryView } from "@/components/recovery/recovery-view";

export const metadata = pageMetadata("Safe recovery coordination");

/** Recovery coordination page (Safe Hub handovers and dual confirmation). */
export default function RecoveryPage(): ReactElement {
  return (
    <AppShell>
      <RecoveryView />
    </AppShell>
  );
}
