import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Safe Messages",
  description: "Privacy-safe conversations with the other party about a potential match.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function MessagesLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
