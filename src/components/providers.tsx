"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CheckCircle2, AlertTriangle, Info, X, ShieldAlert } from "lucide-react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "STAFF" | "ADMIN";
  phone?: string | null;
  emailVerified: boolean;
  isDemo: boolean;
  institutionId?: string | null;
  institution?: {
    id: string;
    name: string;
    slug: string;
    securityOffice?: string | null;
  } | null;
}

interface ToastItem {
  id: string;
  type: "success" | "error" | "info" | "warning";
  title: string;
  description?: string;
}

interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  unreadNotifications: number;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  theme: "dark" | "light";
  toggleTheme: () => void;
  toast: (t: Omit<ToastItem, "id">) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setUnreadNotifications(data.unreadNotifications ?? 0);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setUser(data.user ?? null);
        setUnreadNotifications(data.unreadNotifications ?? 0);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const savedTheme =
      typeof window !== "undefined" ? localStorage.getItem("lfd_theme") : null;
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
      queueMicrotask(() => {
        if (active) setTheme(savedTheme);
      });
    } else {
      document.documentElement.classList.add("dark");
    }
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("lfd_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadNotifications(0);
    toast({ type: "info", title: "Signed out" });
  }, [toast]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        unreadNotifications,
        refreshAuth,
        logout,
        theme,
        toggleTheme,
        toast,
      }}
    >
      {children}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-20 right-4 z-50 flex flex-col gap-2.5 sm:bottom-5 max-w-sm w-full pointer-events-none px-2 sm:px-0"
      >
        {toasts.map((t) => {
          const icon =
            t.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            ) : t.type === "error" ? (
              <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
            ) : t.type === "warning" ? (
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
            ) : (
              <Info className="h-5 w-5 text-cyan-400 shrink-0" />
            );

          return (
            <div
              key={t.id}
              className="pointer-events-auto glass-card rounded-2xl p-3.5 shadow-2xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-3"
            >
              {icon}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== t.id))
                }
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-200 p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
