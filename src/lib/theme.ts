/**
 * Theme persistence shared by the root layout (pre-paint inline script) and
 * the client-side ThemeProvider. Kept free of "use client" so the server can
 * import the inline script string.
 */

export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "lfd_theme";
export const DEFAULT_THEME: Theme = "dark";
export const THEME_CHANGE_EVENT = "lfd:theme-change";

/**
 * Runs synchronously while the HTML is parsed, before first paint, so a saved
 * light theme never flashes dark. Wrapped in try/catch because storage can be
 * unavailable (private mode, disabled cookies).
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});document.documentElement.classList.toggle("dark",t!=="light")}catch(e){}})();`;

/** Narrow an arbitrary value to a supported theme. */
export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

// In-memory fallback so toggling still works when storage is blocked.
let memoryTheme: Theme = DEFAULT_THEME;

/** Read the persisted theme (browser only). */
export function readStoredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : memoryTheme;
  } catch {
    return memoryTheme;
  }
}

/** Persist the theme (browser only); never throws. */
export function writeStoredTheme(theme: Theme): void {
  memoryTheme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage unavailable: the in-memory value keeps the session consistent.
  }
}

/** Reflect the theme on <html> so Tailwind's `dark:` variant applies. */
export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}
