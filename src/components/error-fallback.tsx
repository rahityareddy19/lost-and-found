"use client";

import React from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { ButtonLink, GradientButton } from "@/components/ui/button";
import { StatusPanel } from "@/components/ui/status-panel";

/**
 * Extract Next.js's server-log correlation id. Only the opaque digest is
 * shown to users; the error message itself is never rendered because it can
 * contain internal details (OWASP: information exposure through errors).
 */
export function getErrorDigest(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return undefined;
  }
  return typeof error.digest === "string" ? error.digest : undefined;
}

export interface ErrorFallbackProps {
  error: unknown;
  /** Re-fetch and re-render the failed segment. */
  retry: () => void;
}

/** Accessible, information-safe error screen shared by error boundaries. */
export function ErrorFallback({ error, retry }: ErrorFallbackProps): React.ReactElement {
  const digest = getErrorDigest(error);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen flex-1 items-center justify-center p-6 focus:outline-none"
    >
      <StatusPanel
        alert
        tone="danger"
        icon={<AlertTriangle className="h-6 w-6" />}
        title="Something went wrong"
        description="We couldn't load this page. Please try again, or return to the home page."
        actions={
          <>
            <GradientButton onClick={retry}>
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Try again
            </GradientButton>
            <ButtonLink href="/" variant="secondary">
              <Home aria-hidden="true" className="h-4 w-4" />
              Return home
            </ButtonLink>
          </>
        }
        footnote={
          digest ? (
            <>
              If this keeps happening, contact campus support with reference{" "}
              <code className="font-mono">{digest}</code>.
            </>
          ) : undefined
        }
      />
    </main>
  );
}
