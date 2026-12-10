"use client";

import React from "react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/providers";
import {
  DashboardContent,
  DashboardSignIn,
  DashboardSkeleton,
} from "@/components/dashboard/dashboard-content";

/** Personal recovery dashboard: summary counts, match alerts, reports, cases and agent log. */
export default function DashboardPage(): React.ReactElement {
  const { user, authLoading } = useApp();

  let content: React.ReactElement;
  if (authLoading) {
    content = <DashboardSkeleton />;
  } else if (!user) {
    content = <DashboardSignIn />;
  } else {
    // Keyed by user so switching demo personas reloads the dashboard.
    content = <DashboardContent key={user.id} user={user} />;
  }

  return <AppShell>{content}</AppShell>;
}
