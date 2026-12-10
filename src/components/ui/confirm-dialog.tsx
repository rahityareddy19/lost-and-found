"use client";

import React, { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import { buttonClassName, focusRingClassName } from "./button";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Styles the confirm action as destructive (red). */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal (WAI-ARIA dialog pattern): labelled and
 * described, initial focus on Cancel (the safe choice), focus trapped inside,
 * Escape or backdrop click cancels, page scroll locked, and focus returned to
 * the opener on close. Portalled to <body> so transformed or blurred
 * ancestors cannot clip the fixed overlay.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps): React.ReactPortal | null {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const panelRef = useFocusTrap<HTMLDivElement>({
    active: open,
    onEscape: onCancel,
    initialFocusRef: cancelRef,
  });

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={onCancel}
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="glass-card relative w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-white/15 dark:bg-[#12162e]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                destructive
                  ? "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                  : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
              )}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 id={titleId} className="text-base font-bold">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className={cn(
              "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100",
              focusRingClassName
            )}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <p
          id={descriptionId}
          className="text-sm leading-relaxed text-slate-600 dark:text-slate-300"
        >
          {description}
        </p>
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className={buttonClassName("secondary")}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={buttonClassName(destructive ? "danger" : "primary")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
