import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify Email",
  description: "Confirm your campus email address to unlock reporting and messaging.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function VerifyEmailLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
