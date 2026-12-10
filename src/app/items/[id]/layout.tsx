import type React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Item Details",
  description: "Details, last-known location and status for a lost or found item report.",
};

/** Pass-through segment layout that only supplies route metadata. */
export default function ItemDetailsLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
