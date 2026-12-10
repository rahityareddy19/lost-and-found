"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/toast-provider";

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

interface SessionPayload {
  user: AuthUser | null;
  unreadNotifications: number;
}

interface AuthContextValue extends SessionPayload {
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Fetch the current session; `null` on network or server failure. */
async function fetchSession(signal?: AbortSignal): Promise<SessionPayload | null> {
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store", signal });
    if (!res.ok) return null;
    const data: Partial<SessionPayload> = await res.json();
    return {
      user: data.user ?? null,
      unreadNotifications: data.unreadNotifications ?? 0,
    };
  } catch {
    return null; // Offline or aborted: keep the previous session state.
  }
}

/** Session state (current user + unread notification count). */
export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const { toast } = useToast();
  const [session, setSession] = useState<SessionPayload>({
    user: null,
    unreadNotifications: 0,
  });
  const [authLoading, setAuthLoading] = useState(true);

  const refreshAuth = useCallback(async (): Promise<void> => {
    const next = await fetchSession();
    if (next) setSession(next);
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchSession(controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      if (next) setSession(next);
      setAuthLoading(false);
    });
    return () => controller.abort();
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!res) {
      toast({
        type: "error",
        title: "Could not sign out",
        description: "Check your connection and try again.",
      });
      return;
    }
    setSession({ user: null, unreadNotifications: 0 });
    toast({ type: "info", title: "Signed out" });
  }, [toast]);

  const value = useMemo(
    () => ({ ...session, authLoading, refreshAuth, logout }),
    [session, authLoading, refreshAuth, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Session state and actions. Must be used inside `<AuthProvider>`. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
