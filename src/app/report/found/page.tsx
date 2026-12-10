import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { FoundReportWizard } from "@/components/report/found-report-wizard";

export const metadata: Metadata = {
  title: "Report a found item",
  description:
    "Log an item you found on campus with a private ownership secret so only the real owner can claim it.",
};

/** Found-item report wizard (`/report/found`). */
export default function ReportFoundPage(): ReactElement {
  return (
    <AppShell>
      <FoundReportWizard />
    </AppShell>
  );
}
