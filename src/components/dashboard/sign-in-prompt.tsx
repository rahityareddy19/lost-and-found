"use client";

import React from "react";
import { UserCheck } from "lucide-react";
import { ButtonLink, GradientButton, SecondaryButton } from "@/components/ui";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { DEMO_PERSONAS, useDemoLogin, type DemoPersona } from "./use-demo-login";

const DEMO_HINT = "Or launch a preloaded demo account instantly.";

/** One-click demo persona buttons (only rendered when demo mode is enabled). */
function DemoPersonaButtons({ onSignedIn }: { onSignedIn?: () => void }): React.ReactElement {
  const { startDemo, pendingPersona } = useDemoLogin();
  const busy = pendingPersona !== null;

  async function handleDemo(persona: DemoPersona): Promise<void> {
    const signedIn = await startDemo(persona);
    if (signedIn) onSignedIn?.();
  }

  return (
    <>
      {DEMO_PERSONAS.map((persona, index) => {
        const Button = index === 0 ? GradientButton : SecondaryButton;
        return (
          <Button
            key={persona.id}
            type="button"
            disabled={busy}
            aria-busy={pendingPersona === persona.id}
            onClick={() => void handleDemo(persona.id)}
          >
            {pendingPersona === persona.id ? "Starting demo…" : persona.label}
          </Button>
        );
      })}
    </>
  );
}

/**
 * Signed-out call to action. Offers one-click demo personas when
 * `NEXT_PUBLIC_DEMO_MODE` allows it, otherwise only the regular sign-in link.
 * The heading level is configurable so it fits the page outline (h1 when it
 * is the whole page, h2 under an existing page title).
 */
export function SignInPrompt({
  title,
  description,
  headingLevel = 2,
  onSignedIn,
}: {
  title: string;
  /** Mode-neutral explanation; a demo hint is appended when demo mode is on. */
  description: string;
  headingLevel?: 1 | 2;
  /** Called after a demo session starts (e.g. to re-fetch data that returned 401). */
  onSignedIn?: () => void;
}): React.ReactElement {
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <div className="glass-card rounded-3xl p-10 text-center flex flex-col items-center justify-center gap-3">
      <div
        aria-hidden="true"
        className="h-14 w-14 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-700 dark:text-violet-300"
      >
        <UserCheck className="h-7 w-7" />
      </div>
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
        {DEMO_MODE_ENABLED ? `${description} ${DEMO_HINT}` : description}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        {DEMO_MODE_ENABLED ? (
          <>
            <DemoPersonaButtons onSignedIn={onSignedIn} />
            <ButtonLink variant="secondary" href="/auth/login">
              All Login Options
            </ButtonLink>
          </>
        ) : (
          <ButtonLink variant="primary" href="/auth/login">
            Sign In
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
