import type React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatUnreadCount, type NavItem } from "./navigation";

export type NavLinkVariant = "header" | "sidebar" | "drawer" | "tab";

const VARIANT_CLASSES: Record<NavLinkVariant, string> = {
  header:
    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
  sidebar:
    "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
  drawer:
    "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
  tab: "relative flex h-full flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
};

// Active links get a tinted pill + heavier weight (not colour alone, WCAG 1.4.1).
const STATE_CLASSES: Record<
  NonNullable<NavItem["tone"]> | "tab",
  { active: string; idle: string }
> = {
  default: {
    active: "border-violet-500/30 bg-violet-500/15 font-semibold text-violet-800 dark:text-white",
    idle: "border-transparent text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/[0.06]",
  },
  admin: {
    active: "border-amber-500/40 bg-amber-500/20 font-semibold text-amber-900 dark:text-amber-200",
    idle: "border-amber-500/20 bg-amber-500/5 text-amber-800 hover:bg-amber-500/15 dark:text-amber-300",
  },
  tab: {
    active:
      "font-semibold text-violet-700 before:absolute before:top-0 before:h-0.5 before:w-8 before:rounded-full before:bg-current dark:text-pink-300",
    idle: "text-slate-600 dark:text-slate-400",
  },
};

/** Class names for a navigation link in the given variant and state. */
export function navLinkClassName(
  variant: NavLinkVariant,
  active: boolean,
  tone: NavItem["tone"] = "default"
): string {
  const state = STATE_CLASSES[variant === "tab" ? "tab" : tone];
  return cn(VARIANT_CLASSES[variant], active ? state.active : state.idle);
}

/** Visual unread-count pill; the count is exposed to AT by the link itself. */
export function UnreadBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}): React.ReactElement | null {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-full bg-pink-700 px-1.5 py-0.5 text-xs font-bold leading-none text-white",
        className
      )}
    >
      {formatUnreadCount(count)}
    </span>
  );
}

export interface NavLinkProps {
  item: NavItem;
  active: boolean;
  variant: NavLinkVariant;
  /** Unread count announced with the link name and shown as a badge. */
  badgeCount?: number;
  showIcon?: boolean;
  onNavigate?: () => void;
}

/** A navigation link with `aria-current="page"` when it is the current page. */
export function NavLink({
  item,
  active,
  variant,
  badgeCount = 0,
  showIcon = true,
  onNavigate,
}: NavLinkProps): React.ReactElement {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={navLinkClassName(variant, active, item.tone)}
    >
      {showIcon && (
        <Icon
          aria-hidden="true"
          className={variant === "header" ? "h-3.5 w-3.5" : "h-4 w-4 shrink-0"}
        />
      )}
      <span>{item.label}</span>
      {badgeCount > 0 && (
        <>
          <span className="sr-only">, {badgeCount} unread</span>
          <UnreadBadge count={badgeCount} className="ml-auto" />
        </>
      )}
    </Link>
  );
}
