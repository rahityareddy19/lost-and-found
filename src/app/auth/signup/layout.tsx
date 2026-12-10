import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a campus account to report lost or found items and receive AI match alerts.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function SignupLayout({ children }: { children: React.ReactNode }): React.ReactNode {
  return children;
}
