"use client";

import React from "react";
import { AuthProvider, useAuth, type AuthUser } from "@/components/auth-provider";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import {
  ToastProvider,
  useToast,
  type ToastOptions,
  type ToastType,
} from "@/components/toast-provider";
import type { Theme } from "@/lib/theme";

export type { AuthUser, Theme, ToastOptions, ToastType };

/** Root client providers: theme, toasts, then auth (which raises toasts). */
export function AppProviders({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  unreadNotifications: number;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  theme: Theme;
  toggleTheme: () => void;
  toast: (options: ToastOptions) => void;
}

/**
 * Convenience hook combining auth, theme and toast state. Prefer the focused
 * hooks (`useAuth`, `useTheme`, `useToast`) in new code so components only
 * re-render for the state they use.
 */
export function useApp(): AppContextValue {
  const { user, authLoading, unreadNotifications, refreshAuth, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  return {
    user,
    authLoading,
    unreadNotifications,
    refreshAuth,
    logout,
    theme,
    toggleTheme,
    toast,
  };
}
