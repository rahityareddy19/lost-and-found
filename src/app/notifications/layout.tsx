import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Updates about your reports, matches, ownership verifications and handovers.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function NotificationsLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
