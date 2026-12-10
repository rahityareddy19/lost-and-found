"use client";

import type { ReactElement } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { GlassCard, SecondaryButton } from "@/components/ui";
import { FormFeedback } from "@/components/auth/form-feedback";
import { LoginForm } from "@/components/auth/login-form";
import {
  DEFAULT_DEMO_PERSONA,
  DEMO_PERSONAS,
  DemoAccountsPanel,
} from "@/components/auth/demo-personas";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { PASSWORD_ACTION, useSignIn } from "@/components/auth/use-sign-in";
import { cn } from "@/lib/utils";

const LOGIN_ERROR_ID = "login-error";

/** Multicolour "G" mark for the simulated campus SSO button. */
function GoogleMark(): ReactElement {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.6 0 12s.6 3.7 1.6 5.6l3.7-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"
      />
    </svg>
  );
}

/** Text announced by the polite status region while a sign-in is pending. */
function pendingMessage(pendingAction: string | null): string {
  if (!pendingAction) return "";
  if (pendingAction === PASSWORD_ACTION) return "Signing in…";
  const persona = DEMO_PERSONAS.find((p) => p.id === pendingAction);
  return persona ? `Signing in as ${persona.name}…` : "Signing in…";
}

/** Sign-in screen: credentials form plus one-click demo personas in Demo Mode. */
export function LoginView(): ReactElement {
  const { error, failedAction, pendingAction, signInWithPassword, signInAsPersona } = useSignIn();
  const busy = pendingAction !== null;

  return (
    <div className="max-w-5xl mx-auto py-6 grid lg:grid-cols-12 gap-6 items-start">
      <GlassCard
        className={cn(
          "lg:col-span-7 p-6 sm:p-8 space-y-6",
          !DEMO_MODE_ENABLED && "lg:col-span-8 lg:col-start-3"
        )}
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Campus Account Access
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold">Sign in to Detective</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track reports, answer ownership verifications, and message safely.
          </p>
        </div>

        <FormFeedback id={LOGIN_ERROR_ID} message={error} />
        <p role="status" className="sr-only">
          {pendingMessage(pendingAction)}
        </p>

        <LoginForm
          submitting={pendingAction === PASSWORD_ACTION}
          busy={busy}
          errorId={LOGIN_ERROR_ID}
          invalid={Boolean(error) && failedAction === PASSWORD_ACTION}
          onSubmit={(email, password) => void signInWithPassword(email, password)}
        />

        {DEMO_MODE_ENABLED && (
          <>
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-slate-200 dark:border-white/10" />
              </div>
              <p className="relative flex justify-center text-xs uppercase">
                <span className="bg-white dark:bg-[#11152b] px-3 font-medium text-slate-600 dark:text-slate-300">
                  Or continue with
                </span>
              </p>
            </div>

            <SecondaryButton
              type="button"
              aria-disabled={busy || undefined}
              aria-busy={pendingAction === DEFAULT_DEMO_PERSONA.id || undefined}
              onClick={() => {
                if (!busy) void signInAsPersona(DEFAULT_DEMO_PERSONA);
              }}
              className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              <GoogleMark />
              Google Campus SSO (Demo Instant Login)
            </SecondaryButton>
          </>
        )}

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          New to campus?{" "}
          <Link
            href="/auth/signup"
            className="font-semibold text-violet-700 dark:text-violet-300 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            Create an account
          </Link>
        </p>
      </GlassCard>

      {DEMO_MODE_ENABLED && (
        <DemoAccountsPanel
          className="lg:col-span-5"
          pendingId={pendingAction}
          busy={busy}
          onSelect={(persona) => void signInAsPersona(persona)}
        />
      )}
    </div>
  );
}
