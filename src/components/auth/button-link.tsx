import Link from "next/link";
import type { ComponentProps, ReactElement } from "react";
import { cn } from "@/lib/utils";

const BASE_CLASSES =
  "inline-flex min-h-6 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-950";

const VARIANT_CLASSES = {
  primary: "gradient-brand text-white shadow-lg shadow-pink-500/20 hover:opacity-95",
  secondary:
    "border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.12]",
} as const;

export type ButtonLinkVariant = keyof typeof VARIANT_CLASSES;

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonLinkVariant;
};

/**
 * Navigation link styled like `GradientButton` / `SecondaryButton`.
 *
 * Replaces the invalid `<Link><button/></Link>` nesting (two focus stops and
 * conflicting roles) with a single, correctly announced link.
 */
export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ButtonLinkProps): ReactElement {
  return <Link {...props} className={cn(BASE_CLASSES, VARIANT_CLASSES[variant], className)} />;
}
