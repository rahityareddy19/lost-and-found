import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request a password reset link for your campus account.",
  robots: { index: false, follow: false },
};

/** Pass-through segment layout that only supplies route metadata. */
export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
