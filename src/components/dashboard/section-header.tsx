import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Card heading (`h2`) with an optional decorative icon and a trailing link. */
export function SectionHeader({
  title,
  icon,
  href,
  linkText,
}: {
  title: string;
  icon?: React.ReactNode;
  href?: string;
  linkText?: string;
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold flex items-center gap-2">
        {icon}
        {title}
      </h2>
      {href && linkText && (
        <Link
          href={href}
          className="inline-flex min-h-6 items-center gap-1 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline"
        >
          {linkText} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
