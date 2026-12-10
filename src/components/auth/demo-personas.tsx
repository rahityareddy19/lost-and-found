"use client";

import type { ReactElement } from "react";
import { ArrowRight, KeyRound, Shield, UserCheck } from "lucide-react";
import { GlassCard } from "@/components/ui";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { cn } from "@/lib/utils";

export interface DemoPersona {
  /** Persona key accepted by `POST /api/auth/demo-login`. */
  id: string;
  name: string;
  roleLabel: string;
  email: string;
  scenario: string;
  isAdmin: boolean;
}

/** Seeded demo accounts (see `src/lib/seed.ts`). */
export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: "maya",
    name: "Maya Lin",
    roleLabel: "Student",
    email: "maya.lin@campus.edu",
    scenario: "Lost Laptop & Headphones",
    isAdmin: false,
  },
  {
    id: "alex",
    name: "Alex Rivera",
    roleLabel: "Finder",
    email: "alex.rivera@campus.edu",
    scenario: "Found Laptop & Wallet",
    isAdmin: false,
  },
  {
    id: "jordan",
    name: "Jordan Patel",
    roleLabel: "Student",
    email: "jordan.patel@campus.edu",
    scenario: "Lost ID Card & Found Bottle",
    isAdmin: false,
  },
  {
    id: "admin",
    name: "Officer Elena Vance",
    roleLabel: "Campus Safety Admin",
    email: "admin@campus.edu",
    scenario: "Campus Safety Admin",
    isAdmin: true,
  },
];

/** Persona used by the one-click "Campus SSO" demo button. */
export const DEFAULT_DEMO_PERSONA: DemoPersona = DEMO_PERSONAS[0];

interface DemoAccountsPanelProps {
  /** Id of the persona currently signing in, if any. */
  pendingId: string | null;
  /** True while any sign-in request is in flight. */
  busy: boolean;
  onSelect: (persona: DemoPersona) => void;
  className?: string;
}

/**
 * "Instant Demo Accounts" card with one-click persona sign-in buttons.
 * Renders nothing when demo mode is disabled (the demo-login API 404s then).
 */
export function DemoAccountsPanel({
  pendingId,
  busy,
  onSelect,
  className,
}: DemoAccountsPanelProps): ReactElement | null {
  if (!DEMO_MODE_ENABLED) return null;
  return (
    <GlassCard className={cn("p-6 border-cyan-500/30", className)}>
      <section aria-labelledby="demo-accounts-title" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <h2 id="demo-accounts-title" className="text-lg font-bold">
              Instant Demo Accounts
            </h2>
          </div>
          <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-800 dark:text-cyan-300 px-2.5 py-0.5 text-xs font-semibold">
            1-Click Sign In
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Use any preloaded persona below to explore lost/found reports, AI match breakdowns,
          ownership verification, messaging, and admin tools.
        </p>

        <ul className="space-y-2.5">
          {DEMO_PERSONAS.map((persona) => {
            const pending = pendingId === persona.id;
            const detailsId = `demo-persona-${persona.id}-details`;
            const RoleIcon = persona.isAdmin ? Shield : UserCheck;
            return (
              <li key={persona.id}>
                <button
                  type="button"
                  aria-label={`Sign in as ${persona.name}, ${persona.roleLabel}`}
                  aria-describedby={detailsId}
                  aria-disabled={busy || undefined}
                  aria-busy={pending || undefined}
                  onClick={() => {
                    if (!busy) onSelect(persona);
                  }}
                  className={cn(
                    "w-full text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/[0.04] p-3.5 transition flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
                    busy
                      ? "cursor-not-allowed opacity-60"
                      : "hover:border-violet-400/50 hover:bg-violet-500/10"
                  )}
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <RoleIcon
                        aria-hidden="true"
                        className={cn(
                          "h-4 w-4 shrink-0",
                          persona.isAdmin
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      />
                      <span className="text-sm font-semibold truncate">
                        {persona.isAdmin ? persona.name : `${persona.name} (${persona.roleLabel})`}
                      </span>
                    </span>
                    <span
                      id={detailsId}
                      className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate"
                    >
                      {pending ? "Signing in…" : `${persona.email} · ${persona.scenario}`}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="rounded-xl bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
          <p className="font-semibold text-slate-900 dark:text-slate-200">Manual Demo Passwords:</p>
          <p>
            Students: <code className="text-cyan-800 dark:text-cyan-300">DemoPass123!</code>
          </p>
          <p>
            Admin Staff: <code className="text-amber-800 dark:text-amber-300">AdminPass123!</code>
          </p>
        </div>
      </section>
    </GlassCard>
  );
}
