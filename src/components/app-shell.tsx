"use client";

import React, { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LogIn, LogOut, Menu, Moon, Sparkles, Sun, UserCheck } from "lucide-react";
import { useAuth } from "./auth-provider";
import { useTheme } from "./theme-provider";
import { MOBILE_NAV_DRAWER_ID, MobileNavDrawer } from "./mobile-nav-drawer";
import { NavLink, UnreadBadge } from "./nav-link";
import {
  ADMIN_NAV_ITEM,
  APP_NAV,
  FOOTER_LINKS,
  MOBILE_TAB_NAV,
  NOTIFICATIONS_HREF,
  PRIMARY_NAV,
  isActivePath,
  notificationsLabel,
  type NavItem,
} from "./navigation";
import { focusRingClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ICON_BUTTON_CLASSES = cn(
  "relative inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 p-2 transition hover:bg-slate-200/60 dark:border-white/10 dark:hover:bg-white/10",
  focusRingClassName
);

function withAdmin(items: readonly NavItem[], isAdminOrStaff: boolean): readonly NavItem[] {
  return isAdminOrStaff ? [...items, ADMIN_NAV_ITEM] : items;
}

/** Header links for md+ screens. Uses the pathname, so render inside Suspense. */
function PrimaryNav({ isAdminOrStaff }: { isAdminOrStaff: boolean }): React.ReactElement {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {withAdmin(PRIMARY_NAV, isAdminOrStaff).map((item) => (
          <li key={item.href}>
            <NavLink
              item={item}
              variant="header"
              active={isActivePath(pathname, item.href, item.exact)}
              showIcon={item.tone === "admin"}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Full navigation in the lg+ sidebar. Uses the pathname, so render inside Suspense. */
function SidebarNav({
  isAdminOrStaff,
  unreadNotifications,
}: {
  isAdminOrStaff: boolean;
  unreadNotifications: number;
}): React.ReactElement {
  const pathname = usePathname();
  return (
    <nav aria-label="Sidebar">
      <ul className="space-y-1.5">
        {withAdmin(APP_NAV, isAdminOrStaff).map((item) => (
          <li key={item.href} className={item.tone === "admin" ? "pt-2" : undefined}>
            <NavLink
              item={item}
              variant="sidebar"
              active={isActivePath(pathname, item.href, item.exact)}
              badgeCount={item.href === NOTIFICATIONS_HREF ? unreadNotifications : 0}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Fixed bottom tab bar below the lg breakpoint. */
function MobileTabBar(): React.ReactElement {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mobile"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0b0e1d]/95"
    >
      <ul className="grid h-16 grid-cols-5">
        {MOBILE_TAB_NAV.map((item) => (
          <li key={item.href}>
            <NavLink
              item={item}
              variant="tab"
              active={isActivePath(pathname, item.href, item.exact)}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function BrandLink(): React.ReactElement {
  return (
    <Link href="/" className="group flex items-center gap-2.5 rounded-xl">
      <span
        aria-hidden="true"
        className="gradient-brand flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-lg shadow-pink-500/20 transition motion-safe:group-hover:scale-105"
      >
        <Sparkles className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight sm:text-base">
          Lost &amp; Found <span className="gradient-brand-text">Detective</span>
        </span>
        <span className="hidden text-xs text-slate-600 sm:block dark:text-slate-400">
          AI-Assisted Campus Recovery
        </span>
      </span>
    </Link>
  );
}

function DemoModeBadge(): React.ReactElement {
  return (
    <span className="hidden items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-800 md:inline-flex dark:text-cyan-300">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-cyan-500 motion-safe:animate-pulse"
      />
      Demo Mode
    </span>
  );
}

function ThemeToggle(): React.ReactElement {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      className={ICON_BUTTON_CLASSES}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="h-4 w-4 text-amber-300" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4 text-violet-700" />
      )}
    </button>
  );
}

function NotificationsLink({ count }: { count: number }): React.ReactElement {
  return (
    <Link
      href={NOTIFICATIONS_HREF}
      aria-label={notificationsLabel(count)}
      className={ICON_BUTTON_CLASSES}
    >
      <Bell aria-hidden="true" className="h-4 w-4" />
      <UnreadBadge count={count} className="absolute -right-1.5 -top-1.5 h-5 px-1" />
    </Link>
  );
}

function AccountControls(): React.ReactElement {
  const router = useRouter();
  const { user, logout } = useAuth();

  if (!user) {
    return (
      <Link
        href="/auth/login"
        className={cn(
          "gradient-brand inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-pink-500/20 sm:text-sm",
          focusRingClassName
        )}
      >
        <LogIn aria-hidden="true" className="h-4 w-4" />
        <span>Sign In</span>
      </Link>
    );
  }

  const handleSignOut = async (): Promise<void> => {
    await logout();
    router.push("/");
  };

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/dashboard"
        className={cn(
          "hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-xs font-medium sm:flex dark:border-white/10 dark:bg-white/[0.05]",
          focusRingClassName
        )}
      >
        <UserCheck
          aria-hidden="true"
          className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
        />
        <span className="sr-only">Signed in as </span>
        <span className="max-w-[110px] truncate">{user.name}</span>
      </Link>
      <button
        type="button"
        onClick={handleSignOut}
        title="Sign out"
        aria-label="Sign out"
        className={cn(
          ICON_BUTTON_CLASSES,
          "hover:bg-rose-500/15 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
        )}
      >
        <LogOut aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}

function SafetyNotice(): React.ReactElement {
  return (
    <aside
      aria-labelledby="ai-safety-notice-title"
      className="glass-card space-y-1.5 rounded-2xl p-3.5 text-xs"
    >
      <p id="ai-safety-notice-title" className="font-semibold text-violet-700 dark:text-violet-300">
        AI-Assisted Safety Notice
      </p>
      <p className="leading-relaxed text-slate-600 dark:text-slate-400">
        Matches are AI-assisted suggestions—never proof of ownership. Always meet at a Campus Safe
        Hub.
      </p>
    </aside>
  );
}

function SiteFooter(): React.ReactElement {
  return (
    <footer className="mb-16 border-t border-slate-200 bg-white/40 px-4 py-8 sm:px-6 lg:mb-0 dark:border-white/10 dark:bg-black/20">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-slate-600 md:flex-row dark:text-slate-400">
        <p className="flex items-center gap-2">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Lost &amp; Found Detective
          </span>
          <span aria-hidden="true">·</span>
          <span>AI-assisted campus recovery network</span>
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-4">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="rounded underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-center md:text-right">
          AI matches are advisory only and do not guarantee ownership.
        </p>
      </div>
    </footer>
  );
}

/**
 * Application chrome: sticky header, optional sidebar / mobile drawer, the
 * `#main-content` landmark targeted by the skip link, footer and mobile tab
 * bar. Components that read the pathname are wrapped in Suspense so pages
 * with dynamic params can still prerender the rest of the shell.
 */
export function AppShell({
  children,
  showSidebar = true,
}: {
  children: React.ReactNode;
  showSidebar?: boolean;
}): React.ReactElement {
  const { user, unreadNotifications } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMobileMenu = useCallback((): void => setMobileMenuOpen(false), []);

  const isAdminOrStaff = user?.role === "ADMIN" || user?.role === "STAFF";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-[#090b16]/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {showSidebar && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Navigation menu"
                aria-haspopup="dialog"
                aria-expanded={mobileMenuOpen}
                aria-controls={mobileMenuOpen ? MOBILE_NAV_DRAWER_ID : undefined}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center rounded-xl p-2 hover:bg-slate-200/60 lg:hidden dark:hover:bg-white/10",
                  focusRingClassName
                )}
              >
                <Menu aria-hidden="true" className="h-5 w-5" />
              </button>
            )}
            <BrandLink />
            <DemoModeBadge />
          </div>

          <Suspense fallback={<div aria-hidden="true" className="hidden h-8 w-56 md:block" />}>
            <PrimaryNav isAdminOrStaff={isAdminOrStaff} />
          </Suspense>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <NotificationsLink count={unreadNotifications} />
            <AccountControls />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1">
        {showSidebar && (
          <div className="hidden w-60 shrink-0 flex-col gap-1.5 border-r border-slate-200 px-3 py-6 lg:flex dark:border-white/10">
            <Suspense fallback={<div aria-hidden="true" className="h-64" />}>
              <SidebarNav
                isAdminOrStaff={isAdminOrStaff}
                unreadNotifications={unreadNotifications}
              />
            </Suspense>
            <div className="mt-auto pt-4">
              <SafetyNotice />
            </div>
          </div>
        )}

        {showSidebar && mobileMenuOpen && (
          <Suspense fallback={null}>
            <MobileNavDrawer
              isAdminOrStaff={isAdminOrStaff}
              unreadNotifications={unreadNotifications}
              onClose={closeMobileMenu}
            />
          </Suspense>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-6 pb-24 focus:outline-none sm:px-6 lg:px-8 lg:pb-10"
        >
          {children}
        </main>
      </div>

      <SiteFooter />

      <Suspense fallback={null}>
        <MobileTabBar />
      </Suspense>
    </div>
  );
}
