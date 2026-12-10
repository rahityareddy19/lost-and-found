import {
  Bell,
  Compass,
  FilePlus2,
  Home,
  LayoutDashboard,
  MessageSquare,
  PackageCheck,
  SearchCheck,
  Shield,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on an exact path match (not for nested routes). */
  exact?: boolean;
  /** Visual treatment; staff-only links use the amber "admin" tone. */
  tone?: "default" | "admin";
}

export const NOTIFICATIONS_HREF = "/notifications";

export const ADMIN_NAV_ITEM: NavItem = {
  href: "/admin",
  label: "Staff & Admin",
  icon: Shield,
  tone: "admin",
};

/** Compact links in the desktop header ("Primary" navigation). */
export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/browse", label: "Browse", icon: Compass },
  { href: "/matches", label: "AI Matches", icon: Sparkles },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

/** Full app navigation used by the desktop sidebar and mobile drawer. */
export const APP_NAV: readonly NavItem[] = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/browse", label: "Browse Items", icon: Compass },
  { href: "/report/lost", label: "Report Lost", icon: FilePlus2 },
  { href: "/report/found", label: "Report Found", icon: SearchCheck },
  { href: "/matches", label: "AI Match Center", icon: Sparkles },
  { href: "/messages", label: "Safe Messages", icon: MessageSquare },
  { href: "/recovery", label: "Recovery Hub", icon: PackageCheck },
  { href: NOTIFICATIONS_HREF, label: "Notifications", icon: Bell },
];

/** Bottom tab bar on small screens. */
export const MOBILE_TAB_NAV: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/browse", label: "Browse", icon: Compass },
  { href: "/report/lost", label: "Report", icon: FilePlus2 },
  { href: "/matches", label: "Matches", icon: Sparkles },
  { href: "/messages", label: "Chat", icon: MessageSquare },
];

export const FOOTER_LINKS: readonly Pick<NavItem, "href" | "label">[] = [
  { href: "/browse", label: "Browse Marketplace" },
  { href: "/matches", label: "AI Match Center" },
  { href: "/recovery", label: "Safe Handover Hubs" },
  { href: "/auth/login", label: "Demo Accounts" },
];

/** Whether `href` should be marked as the current page for `pathname`. */
export function isActivePath(pathname: string, href: string, exact = false): boolean {
  if (exact || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Badge text for an unread count, capped so the pill stays compact. */
export function formatUnreadCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/** Accessible name for a notifications link that includes the unread count. */
export function notificationsLabel(count: number): string {
  if (count <= 0) return "Notifications";
  return `Notifications, ${count} unread`;
}
