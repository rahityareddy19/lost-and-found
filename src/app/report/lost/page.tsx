import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { LostReportWizard } from "@/components/report/lost-report-wizard";

export const metadata: Metadata = {
  title: "Report a lost item",
  description:
    "Describe what you lost and where; the Intake and Matching agents search campus found reports for you.",
};

/** Lost-item report wizard (`/report/lost`). */
export default function ReportLostPage(): ReactElement {
  return (
    <AppShell>
      <LostReportWizard />
    </AppShell>
  );
}
