"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X, type LucideIcon } from "lucide-react";
import { focusRingClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastOptions {
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastItem extends ToastOptions {
  id: string;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
  dismissToast: (id: string) => void;
}

const MAX_VISIBLE_TOASTS = 4;

/** Auto-dismiss delay per type; `null` keeps the toast until dismissed. */
const TOAST_DURATION_MS: Record<ToastType, number | null> = {
  success: 6000,
  info: 6000,
  warning: 10000,
  error: null,
};

const TOAST_META: Record<ToastType, { label: string; icon: LucideIcon; iconClassName: string }> = {
  success: {
    label: "Success",
    icon: CheckCircle2,
    iconClassName: "text-emerald-600 dark:text-emerald-400",
  },
  error: {
    label: "Error",
    icon: ShieldAlert,
    iconClassName: "text-rose-600 dark:text-rose-400",
  },
  warning: {
    label: "Warning",
    icon: AlertTriangle,
    iconClassName: "text-amber-600 dark:text-amber-400",
  },
  info: {
    label: "Info",
    icon: Info,
    iconClassName: "text-cyan-700 dark:text-cyan-400",
  },
};

const isUrgent = (type: ToastType): boolean => type === "error" || type === "warning";

let fallbackToastId = 0;

function createToastId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // crypto.randomUUID is unavailable on insecure (non-HTTPS) origins.
  fallbackToastId += 1;
  return `toast-${fallbackToastId}`;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * Auto-dismisses after the type's duration. The countdown pauses while the
 * toast is hovered or focused (WCAG 2.2.1), and Escape dismisses it.
 */
function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}): React.ReactElement {
  const { label, icon: Icon, iconClassName } = TOAST_META[item.type];
  const duration = TOAST_DURATION_MS[item.type];
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remainingMs = useRef(duration ?? 0);
  const paused = hovered || focused;

  useEffect(() => {
    if (duration === null || paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => onDismiss(item.id), remainingMs.current);
    return () => {
      window.clearTimeout(timer);
      remainingMs.current = Math.max(0, remainingMs.current - (Date.now() - startedAt));
    };
  }, [duration, paused, onDismiss, item.id]);

  return (
    <div
      aria-atomic="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onDismiss(item.id);
      }}
      className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl motion-safe:animate-toast-in dark:border-white/10 dark:bg-[#12162e]"
    >
      <Icon aria-hidden="true" className={cn("h-5 w-5 shrink-0", iconClassName)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          <span className="sr-only">{label}: </span>
          {item.title}
        </p>
        {item.description && (
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {item.description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={`Dismiss notification: ${item.title}`}
        className={cn(
          "inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100",
          focusRingClassName
        )}
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * Two persistent live regions: errors/warnings in role="alert" (assertive),
 * success/info in role="status" (polite). They stay mounted even when empty
 * so screen readers register them before content arrives. Each toast is its
 * own atomic unit, so a new toast is read in full without re-reading older
 * ones still on screen.
 */
function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}): React.ReactElement {
  const urgent = toasts.filter((t) => isUrgent(t.type));
  const polite = toasts.filter((t) => !isUrgent(t.type));
  const regionClassName = "flex flex-col gap-2.5";

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-2 sm:bottom-5 sm:px-0">
      <div role="alert" aria-live="assertive" aria-atomic="false" className={regionClassName}>
        {urgent.map((t) => (
          <ToastCard key={t.id} item={t} onDismiss={onDismiss} />
        ))}
      </div>
      <div role="status" aria-live="polite" aria-atomic="false" className={regionClassName}>
        {polite.map((t) => (
          <ToastCard key={t.id} item={t} onDismiss={onDismiss} />
        ))}
      </div>
    </div>
  );
}

/** Provides `toast()` and renders the accessible toast stack. */
export function ToastProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string): void => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((options: ToastOptions): void => {
    const item: ToastItem = { ...options, id: createToastId() };
    setToasts((prev) => [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), item]);
  }, []);

  // Stable value: showing a toast does not re-render every consumer.
  const value = useMemo(() => ({ toast, dismissToast }), [toast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

/** Access the toast API. Must be used inside `<ToastProvider>`. */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
