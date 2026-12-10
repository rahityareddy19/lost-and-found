"use client";

import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Visible, keyboard-reachable descendants of `container`, in DOM order. */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.closest("[inert], [aria-hidden='true']") && el.getClientRects().length > 0
  );
}

export interface UseFocusTrapOptions {
  /** Whether the trap is engaged (e.g. the dialog is open). */
  active: boolean;
  /** Called when the user presses Escape inside the trap. */
  onEscape?: () => void;
  /** Element to focus on activation; defaults to the first focusable child. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Prevent the page behind the trap from scrolling. Defaults to true. */
  lockScroll?: boolean;
  /** Return focus to the previously focused element on release. Defaults to true. */
  restoreFocus?: boolean;
}

/**
 * Modal focus management (WCAG 2.1.2 / 2.4.3): moves focus into the container,
 * cycles Tab / Shift+Tab inside it, closes on Escape, optionally locks body
 * scroll, and restores focus to the opener when released.
 */
export function useFocusTrap<T extends HTMLElement = HTMLDivElement>({
  active,
  onEscape,
  initialFocusRef,
  lockScroll = true,
  restoreFocus = true,
}: UseFocusTrapOptions): RefObject<T | null> {
  const containerRef = useRef<T>(null);
  const handleEscape = useEffectEvent((): void => {
    onEscape?.();
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!active || !container) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFirst = (): void => {
      (getFocusableElements(container)[0] ?? container).focus();
    };

    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    } else {
      focusFirst();
    }

    const previousOverflow = document.body.style.overflow;
    if (lockScroll) document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        handleEscape();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusableElements(container);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      const outside = !container.contains(current);

      if (event.shiftKey && (current === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };

    // Pull focus back if it escapes (e.g. a programmatic focus elsewhere).
    const handleFocusIn = (event: FocusEvent): void => {
      if (event.target instanceof Node && !container.contains(event.target)) {
        focusFirst();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
      if (lockScroll) document.body.style.overflow = previousOverflow;
      if (restoreFocus && opener?.isConnected) opener.focus();
    };
  }, [active, initialFocusRef, lockScroll, restoreFocus]);

  return containerRef;
}
