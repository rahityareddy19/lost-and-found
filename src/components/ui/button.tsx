import type React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Shared keyboard focus indicator (2px, offset 2px, >= 3:1 in both themes). */
export const focusRingClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";

export type ButtonVariant = "primary" | "secondary" | "danger";

const BASE_CLASSES =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "gradient-brand text-white shadow-lg shadow-pink-500/20 hover:opacity-95 motion-safe:active:scale-[0.99]",
  secondary:
    "border border-slate-300 bg-white/70 text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.12]",
  danger: "bg-rose-700 text-white hover:bg-rose-800",
};

/**
 * Class names for a button-styled control. Use it to style a `<Link>` as a
 * button instead of nesting a `<button>` inside a link (invalid HTML).
 */
export function buttonClassName(variant: ButtonVariant = "primary", className?: string): string {
  return cn(BASE_CLASSES, focusRingClassName, VARIANT_CLASSES[variant], className);
}

export type ButtonProps = React.ComponentProps<"button">;

/** Primary call-to-action button. Defaults to `type="button"`. */
export function GradientButton({
  className,
  type = "button",
  ...props
}: ButtonProps): React.ReactElement {
  return <button type={type} className={buttonClassName("primary", className)} {...props} />;
}

/** Secondary / neutral button. Defaults to `type="button"`. */
export function SecondaryButton({
  className,
  type = "button",
  ...props
}: ButtonProps): React.ReactElement {
  return <button type={type} className={buttonClassName("secondary", className)} {...props} />;
}

export type ButtonLinkProps = React.ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
};

/** A navigation link that looks like a button (no nested interactive elements). */
export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ButtonLinkProps): React.ReactElement {
  return <Link className={buttonClassName(variant, className)} {...props} />;
}
