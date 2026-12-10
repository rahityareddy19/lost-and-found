"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Compass,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PackageCheck,
  SearchCheck,
  Shield,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useApp } from "./providers";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/browse", label: "Browse Items", icon: Compass },
  { href: "/report/lost", label: "Report Lost", icon: FilePlus2 },
  { href: "/report/found", label: "Report Found", icon: SearchCheck },
  { href: "/matches", label: "AI Match Center", icon: Sparkles },
  { href: "/messages", label: "Safe Messages", icon: MessageSquare },
  { href: "/recovery", label: "Recovery Hub", icon: PackageCheck },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

function DesktopNavLinks({ isAdminOrStaff }: { isAdminOrStaff: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="hidden md:flex items-center gap-1 text-sm">
      <Link
        href="/browse"
        className={cn(
          "px-3 py-1.5 rounded-lg transition font-medium",
          pathname === "/browse"
            ? "bg-violet-500/15 text-violet-600 dark:text-violet-300"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
        )}
      >
        Browse
      </Link>
      <Link
        href="/matches"
        className={cn(
          "px-3 py-1.5 rounded-lg transition font-medium",
          pathname === "/matches"
            ? "bg-violet-500/15 text-violet-600 dark:text-violet-300"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
        )}
      >
        AI Matches
      </Link>
      <Link
        href="/dashboard"
        className={cn(
          "px-3 py-1.5 rounded-lg transition font-medium",
          pathname === "/dashboard"
            ? "bg-violet-500/15 text-violet-600 dark:text-violet-300"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
        )}
      >
        Dashboard
      </Link>
      {isAdminOrStaff && (
        <Link
          href="/admin"
          className={cn(
            "px-3 py-1.5 rounded-lg transition font-medium inline-flex items-center gap-1.5",
            pathname === "/admin"
              ? "bg-amber-500/15 text-amber-500"
              : "text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
          )}
        >
          <Shield className="h-3.5 w-3.5" /> Staff Admin
        </Link>
      )}
    </nav>
  );
}

function SidebarNavLinks({
  isAdminOrStaff,
  unreadNotifications,
}: {
  isAdminOrStaff: boolean;
  unreadNotifications: number;
}) {
  const pathname = usePathname();
  return (
    <>
      <Link
        href="/"
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
          pathname === "/"
            ? "gradient-brand text-white shadow-md"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
        )}
      >
        <Home className="h-4 w-4" />
        Home
      </Link>

      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-violet-500/15 text-violet-700 dark:text-white border border-violet-500/30"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
            )}
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4" />
              {item.label}
            </span>
            {item.href === "/notifications" && unreadNotifications > 0 && (
              <span className="rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {unreadNotifications}
              </span>
            )}
          </Link>
        );
      })}

      {isAdminOrStaff && (
        <Link
          href="/admin"
          className={cn(
            "mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition border",
            pathname.startsWith("/admin")
              ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
              : "border-amber-500/20 bg-amber-500/5 text-amber-600 dark:text-amber-300 hover:bg-amber-500/15"
          )}
        >
          <Shield className="h-4 w-4" />
          Staff &amp; Admin
        </Link>
      )}
    </>
  );
}

function MobileDrawerLinks({
  isAdminOrStaff,
  onClose,
}: {
  isAdminOrStaff: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="w-72 h-full bg-white dark:bg-[#0e1226] border-r border-white/10 p-4 space-y-1.5 overflow-y-auto">
      <Link
        href="/"
        onClick={onClose}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/10"
      >
        <Home className="h-4 w-4" /> Home
      </Link>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
              pathname === item.href
                ? "bg-violet-500/20 text-violet-300"
                : "hover:bg-white/10"
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
      {isAdminOrStaff && (
        <Link
          href="/admin"
          onClick={onClose}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-400"
        >
          <Shield className="h-4 w-4" /> Staff &amp; Admin
        </Link>
      )}
    </div>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0b0e1d]/95 backdrop-blur-xl grid grid-cols-5 h-16">
      {[
        { href: "/dashboard", label: "Home", icon: LayoutDashboard },
        { href: "/browse", label: "Browse", icon: Compass },
        { href: "/report/lost", label: "Report", icon: FilePlus2 },
        { href: "/matches", label: "Matches", icon: Sparkles },
        { href: "/messages", label: "Chat", icon: MessageSquare },
      ].map((tab) => {
        const Icon = tab.icon;
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[10px] font-medium",
              active
                ? "text-violet-500 dark:text-pink-400"
                : "text-slate-500 dark:text-slate-400"
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({
  children,
  showSidebar = true,
}: {
  children: React.ReactNode;
  showSidebar?: boolean;
}) {
  const router = useRouter();
  const { user, unreadNotifications, logout, theme, toggleTheme } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdminOrStaff = user?.role === "ADMIN" || user?.role === "STAFF";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#090b16]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {showSidebar && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                className="lg:hidden rounded-xl p-2 hover:bg-slate-200/60 dark:hover:bg-white/10"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="h-9 w-9 rounded-xl gradient-brand flex items-center justify-center text-white shadow-lg shadow-pink-500/20 group-hover:scale-105 transition">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="font-bold text-sm sm:text-base tracking-tight block">
                  Lost &amp; Found <span className="gradient-brand-text">Detective</span>
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                  AI-Assisted Campus Recovery
                </span>
              </div>
            </Link>

            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Demo Mode
            </span>
          </div>

          <Suspense fallback={<div className="hidden md:block w-56 h-8" />}>
            <DesktopNavLinks isAdminOrStaff={isAdminOrStaff} />
          </Suspense>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="rounded-xl p-2 border border-slate-200 dark:border-white/10 hover:bg-slate-200/60 dark:hover:bg-white/10 transition cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-violet-600" />
              )}
            </button>

            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative rounded-xl p-2 border border-slate-200 dark:border-white/10 hover:bg-slate-200/60 dark:hover:bg-white/10 transition"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-pink-500 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </Link>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-3 py-1.5 text-xs font-medium"
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.push("/");
                  }}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-xl p-2 border border-slate-200 dark:border-white/10 hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="gradient-brand inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-md shadow-pink-500/20"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Body with Optional Sidebar */}
      <div className="flex-1 mx-auto w-full max-w-7xl flex">
        {showSidebar && (
          <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-slate-200 dark:border-white/10 px-3 py-6 gap-1.5">
            <Suspense fallback={<div className="space-y-2 h-64" />}>
              <SidebarNavLinks
                isAdminOrStaff={isAdminOrStaff}
                unreadNotifications={unreadNotifications}
              />
            </Suspense>

            <div className="mt-auto pt-4">
              <div className="glass-card rounded-2xl p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-violet-500 dark:text-violet-300">
                  AI-Assisted Safety Notice
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Matches are AI-assisted suggestions—never proof of ownership.
                  Always meet at a Campus Safe Hub.
                </p>
              </div>
            </div>
          </aside>
        )}

        {/* Mobile Drawer */}
        {showSidebar && mobileMenuOpen && (
          <div className="fixed inset-0 top-16 z-40 lg:hidden bg-black/60 backdrop-blur-sm">
            <Suspense fallback={null}>
              <MobileDrawerLinks
                isAdminOrStaff={isAdminOrStaff}
                onClose={() => setMobileMenuOpen(false)}
              />
            </Suspense>
          </div>
        )}

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/10 py-8 px-4 sm:px-6 bg-white/40 dark:bg-black/20 mb-14 lg:mb-0">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Lost &amp; Found Detective
            </span>
            <span>·</span>
            <span>AI-assisted campus recovery network</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/browse" className="hover:underline">
              Browse Marketplace
            </Link>
            <Link href="/matches" className="hover:underline">
              AI Match Center
            </Link>
            <Link href="/recovery" className="hover:underline">
              Safe Handover Hubs
            </Link>
            <Link href="/auth/login" className="hover:underline">
              Demo Accounts
            </Link>
          </div>
          <p className="text-[11px] text-center md:text-right">
            AI matches are advisory only and do not guarantee ownership.
          </p>
        </div>
      </footer>

      <Suspense fallback={null}>
        <MobileBottomNav />
      </Suspense>
    </div>
  );
}
