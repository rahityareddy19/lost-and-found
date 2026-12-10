import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Report a Lost Item",
  description: "Describe what you lost so the AI matching agent can search found reports for you.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function ReportLostLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
