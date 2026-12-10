"use client";

import React, { useRef } from "react";
import { focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Count bubble shown on a tab (announced with its label). */
export interface TabBadge {
  count: number;
  /** Spoken after the count, e.g. "pending". */
  label: string;
  tone: "amber" | "rose";
}

/** One tab in the tab list. */
export interface TabDefinition<Id extends string> {
  id: Id;
  label: string;
  badge?: TabBadge;
}

interface AdminTabsProps<Id extends string> {
  /** Accessible name of the tab list. */
  label: string;
  /** Prefix for generated tab/panel ids; must be unique on the page. */
  idPrefix: string;
  tabs: ReadonlyArray<TabDefinition<Id>>;
  activeId: Id;
  onChange: (id: Id) => void;
  /** Renders the content of the active panel only. */
  renderPanel: (id: Id) => React.ReactNode;
}

const BADGE_TONES: Record<TabBadge["tone"], string> = {
  amber: "bg-amber-500 text-slate-950",
  rose: "bg-rose-700 text-white",
};

const tabId = (prefix: string, id: string): string => `${prefix}-tab-${id}`;
const panelId = (prefix: string, id: string): string => `${prefix}-panel-${id}`;

/** Index reached by an arrow/Home/End key press, or null for other keys. */
function nextIndex(key: string, current: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/**
 * WAI-ARIA Tabs pattern (automatic activation): one tab stop for the list
 * (roving tabindex), Left/Right/Home/End move focus and selection, and each
 * tab controls a labelled tabpanel. Inactive panels stay in the DOM (hidden)
 * so every `aria-controls` reference resolves, but only the active panel
 * renders its content.
 */
export function AdminTabs<Id extends string>({
  label,
  idPrefix,
  tabs,
  activeId,
  onChange,
  renderPanel,
}: AdminTabsProps<Id>): React.ReactElement {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const current = tabs.findIndex((t) => t.id === activeId);
    const target = nextIndex(event.key, current, tabs.length);
    if (target === null) return;
    event.preventDefault();
    onChange(tabs[target].id);
    tabRefs.current[target]?.focus();
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="flex flex-wrap gap-2"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabId(idPrefix, tab.id)}
              aria-selected={selected}
              aria-controls={panelId(idPrefix, tab.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center rounded-xl px-3.5 py-2 text-xs font-semibold transition",
                focusRingClassName,
                selected
                  ? "gradient-brand text-white shadow"
                  : "bg-slate-900/[0.06] text-slate-700 hover:bg-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/10"
              )}
            >
              {tab.label}
              {tab.badge && tab.badge.count > 0 && (
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    BADGE_TONES[tab.badge.tone]
                  )}
                >
                  {tab.badge.count}
                  <span className="sr-only"> {tab.badge.label}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            id={panelId(idPrefix, tab.id)}
            aria-labelledby={tabId(idPrefix, tab.id)}
            hidden={!selected}
            tabIndex={0}
            className={cn("rounded-2xl", focusRingClassName)}
          >
            {selected && renderPanel(tab.id)}
          </div>
        );
      })}
    </div>
  );
}
