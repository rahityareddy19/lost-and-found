"use client";

import React from "react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/providers";
import { isStaff } from "@/lib/policy";
import { AdminAccessGate } from "./_components/admin-access-gate";
import { AdminConsole, AdminLoading } from "./_components/admin-console";

/**
 * Staff & admin console. Thin composition: auth gating here, data loading and
 * every section live in `./_components`. Authorisation is enforced again by
 * the `/api/admin/*` routes; this check only decides what to render.
 */
export default function AdminDashboardPage(): React.ReactElement {
  const { user, authLoading } = useApp();

  let content: React.ReactNode;
  if (authLoading) {
    content = <AdminLoading />;
  } else if (user && isStaff(user)) {
    content = <AdminConsole viewerId={user.id} />;
  } else {
    content = <AdminAccessGate />;
  }

  return <AppShell>{content}</AppShell>;
}
