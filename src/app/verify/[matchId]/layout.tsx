import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify Ownership",
  description: "Answer private verification questions to prove ownership before a handover.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function VerifyOwnershipLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
