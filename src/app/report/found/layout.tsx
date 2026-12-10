import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Report a Found Item",
  description: "Log an item you found so its owner can be matched and verified securely.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function ReportFoundLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
