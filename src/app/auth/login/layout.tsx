import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to report, match and recover campus items.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function LoginLayout({ children }: { children: React.ReactNode }): React.ReactNode {
  return children;
}
