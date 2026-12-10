import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Match Center",
  description:
    "Review AI-suggested matches between lost and found reports, then confirm or reject them.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function MatchesLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
