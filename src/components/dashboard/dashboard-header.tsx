import React from "react";
import { Compass, FilePlus2, SearchCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui";

/** Greeting, institution context and quick report/browse shortcuts. */
export function DashboardHeader({
  firstName,
  institutionName,
}: {
  firstName: string;
  institutionName: string | null;
}): React.ReactElement {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
          {institutionName || "Campus Recovery Workspace"}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">Welcome back, {firstName}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Monitor your active items, AI-assisted matches, and recovery steps.
        </p>
      </div>
      <nav aria-label="Quick actions" className="flex flex-wrap gap-2.5">
        <ButtonLink href="/report/lost" variant="primary">
          <FilePlus2 aria-hidden="true" className="h-4 w-4" /> Report Lost Item
        </ButtonLink>
        <ButtonLink variant="secondary" href="/report/found">
          <SearchCheck aria-hidden="true" className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />{" "}
          Report Found Item
        </ButtonLink>
        <ButtonLink variant="secondary" href="/browse">
          <Compass aria-hidden="true" className="h-4 w-4" /> Browse Items
        </ButtonLink>
      </nav>
    </div>
  );
}
