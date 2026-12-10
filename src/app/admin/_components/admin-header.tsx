import React from "react";
import { Download, Shield } from "lucide-react";
import { buttonClassName } from "@/components/ui";
import type { AdminOverview } from "@/types/admin";

/** Staff-only CSV export endpoint. */
export const ADMIN_EXPORT_URL = "/api/admin/export";

/** Page title, data scope and CSV export link. */
export function AdminHeader({ scope }: { scope: AdminOverview["scope"] }): React.ReactElement {
  return (
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
          <Shield aria-hidden="true" className="h-4 w-4" /> Campus Safety Operations Console
        </p>
        <h1 className="mt-0.5 text-2xl font-bold sm:text-3xl">Staff &amp; Admin Dashboard</h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {scope ? `Showing data for ${scope.institutionName}` : "Showing data for all campuses"}
        </p>
      </div>
      {/* A styled link, not a button inside a link (no nested interactive elements). */}
      <a href={ADMIN_EXPORT_URL} download className={buttonClassName("secondary", "text-xs")}>
        <Download aria-hidden="true" className="h-4 w-4 text-cyan-700 dark:text-cyan-400" />
        Export Reports CSV
      </a>
    </header>
  );
}
