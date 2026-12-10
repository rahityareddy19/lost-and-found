"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_THEME,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  applyTheme,
  readStoredTheme,
  writeStoredTheme,
  type Theme,
} from "@/lib/theme";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function subscribe(onChange: () => void): () => void {
  // Keep tabs in sync when the theme changes elsewhere.
  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyTheme(readStoredTheme());
    onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

const getServerSnapshot = (): Theme => DEFAULT_THEME;

/**
 * Light/dark theme backed by localStorage. The inline script in the root
 * layout applies the saved theme before first paint; this provider exposes it
 * to React without a hydration mismatch (server snapshot = default theme).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const theme = useSyncExternalStore(subscribe, readStoredTheme, getServerSnapshot);

  // React may reset <html> attributes on a dev Strict Mode remount; re-apply
  // the stored theme before paint. No-op in production.
  useLayoutEffect(() => {
    applyTheme(readStoredTheme());
  }, []);

  const toggleTheme = useCallback((): void => {
    const next: Theme = readStoredTheme() === "dark" ? "light" : "dark";
    writeStoredTheme(next);
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Current theme and a toggle. Must be used inside `<ThemeProvider>`. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
