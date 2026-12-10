"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { focusRingClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NavLink } from "./nav-link";
import { ADMIN_NAV_ITEM, APP_NAV, NOTIFICATIONS_HREF, isActivePath } from "./navigation";

export const MOBILE_NAV_DRAWER_ID = "mobile-nav-drawer";

// Matches Tailwind's `lg` breakpoint, where the sidebar replaces the drawer.
const DESKTOP_QUERY = "(min-width: 64rem)";

/** Calls `onClose` after a client-side navigation away from the opening route. */
function useCloseOnRouteChange(pathname: string, onClose: () => void): void {
  const openedAt = useRef(pathname);
  useEffect(() => {
    if (pathname !== openedAt.current) onClose();
  }, [pathname, onClose]);
}

/** Calls `onClose` when the viewport grows to the desktop layout. */
function useCloseAtDesktop(onClose: () => void): void {
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      if (event.matches) onClose();
    };
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [onClose]);
}

export interface MobileNavDrawerProps {
  isAdminOrStaff: boolean;
  unreadNotifications: number;
  /** Must be referentially stable (e.g. from useCallback). */
  onClose: () => void;
}

/**
 * Off-canvas navigation for small screens, implemented as a modal dialog:
 * focus is trapped, Escape / backdrop click / route change close it, page
 * scroll is locked and focus returns to the menu button afterwards.
 * Render it only while open.
 */
export function MobileNavDrawer({
  isAdminOrStaff,
  unreadNotifications,
  onClose,
}: MobileNavDrawerProps): React.ReactPortal | null {
  const pathname = usePathname();
  const panelRef = useFocusTrap<HTMLDivElement>({ active: true, onEscape: onClose });
  useCloseOnRouteChange(pathname, onClose);
  useCloseAtDesktop(onClose);

  if (typeof document === "undefined") return null;

  const items = isAdminOrStaff ? [...APP_NAV, ADMIN_NAV_ITEM] : APP_NAV;

  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        id={MOBILE_NAV_DRAWER_ID}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        tabIndex={-1}
        className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-slate-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-[#0e1226]"
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold">Menu</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className={cn(
              "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10",
              focusRingClassName
            )}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <nav aria-label="Mobile menu">
          <ul className="space-y-1.5">
            {items.map((item) => (
              <li key={item.href} className={item.tone === "admin" ? "pt-2" : undefined}>
                <NavLink
                  item={item}
                  variant="drawer"
                  active={isActivePath(pathname, item.href, item.exact)}
                  badgeCount={item.href === NOTIFICATIONS_HREF ? unreadNotifications : 0}
                  onNavigate={onClose}
                />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>,
    document.body
  );
}
