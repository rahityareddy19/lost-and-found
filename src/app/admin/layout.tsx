import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Staff & Admin",
  description:
    "Moderate reports, review verification attempts and manage campus recovery operations.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function AdminLayout({ children }: { children: React.ReactNode }): React.ReactNode {
  return children;
}
