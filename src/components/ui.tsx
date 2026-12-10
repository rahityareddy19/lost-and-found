"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { AlertTriangle, X } from "lucide-react";

export function GlassCard({
  children,
  className,
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={cn(
        "glass-card rounded-2xl p-5 shadow-lg transition-all duration-200",
        hover &&
          "hover:-translate-y-0.5 hover:border-violet-400/40 hover:shadow-violet-500/10",
        className
      )}
    >
      {children}
    </div>
  );
}

export function GradientButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "gradient-brand inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-pink-500/20 transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        className
      )}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition hover:bg-slate-100 dark:hover:bg-white/[0.12] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        className
      )}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status.toUpperCase();
  let styles =
    "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30";
  if (["LOST", "OPEN", "CRITICAL", "NOT_VERIFIED"].includes(s)) {
    styles = "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30";
  } else if (["FOUND", "INFO", "STRONG", "CYAN"].includes(s)) {
    styles = "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30";
  } else if (
    ["VERIFIED", "RESOLVED", "RECOVERED", "ITEM_RETURNED", "CASE_CLOSED", "APPROVED"].includes(s)
  ) {
    styles =
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
  } else if (
    ["MATCHED", "CONFIRMED", "VERIFYING", "HANDOVER_ARRANGED", "OWNERSHIP_VERIFIED"].includes(s)
  ) {
    styles =
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30";
  } else if (
    ["POSSIBLE", "PENDING", "MANUAL_REVIEW", "NEEDS_MANUAL_REVIEW", "VERIFICATION_PENDING"].includes(s)
  ) {
    styles =
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        styles,
        className
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <div className="glass-card rounded-2xl p-5 animate-pulse space-y-3">
      <div className="h-36 rounded-xl bg-slate-200 dark:bg-white/10" />
      <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-white/10" />
      <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-white/10" />
      <div className="flex gap-2 pt-1">
        <div className="h-6 w-16 rounded-full bg-slate-200 dark:bg-white/10" />
        <div className="h-6 w-20 rounded-full bg-slate-200 dark:bg-white/10" />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="glass-card rounded-3xl p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="h-14 w-14 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
        {icon}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
        {description}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="glass-card rounded-3xl max-w-md w-full p-6 space-y-4 border border-white/15 bg-white dark:bg-[#12162e]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "h-10 w-10 rounded-xl flex items-center justify-center",
                destructive
                  ? "bg-rose-500/20 text-rose-400"
                  : "bg-amber-500/20 text-amber-400"
              )}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {description}
        </p>
        <div className="flex justify-end gap-2.5 pt-2">
          <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
          <button
            onClick={onConfirm}
            className={cn(
              "rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer transition",
              destructive
                ? "bg-rose-600 hover:bg-rose-500"
                : "gradient-brand hover:opacity-95"
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
