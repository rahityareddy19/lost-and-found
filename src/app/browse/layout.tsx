import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse Items",
  description:
    "Search and filter lost and found reports across campus by category, location and date.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function BrowseLayout({ children }: { children: React.ReactNode }): React.ReactNode {
  return children;
}
