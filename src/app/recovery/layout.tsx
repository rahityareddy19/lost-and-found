import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recovery Hub",
  description: "Arrange safe handovers at campus hubs and track item recovery to completion.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function RecoveryLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
