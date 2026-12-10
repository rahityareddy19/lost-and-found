"use client";

import React, { useState } from "react";
import { Shield } from "lucide-react";
import { EmptyState, GradientButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import type { DemoPersona } from "@/lib/constants";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";

const DEMO_LOGIN_URL = "/api/auth/demo-login";
const ADMIN_DEMO_PERSONA: DemoPersona = "admin";

/** Shown to signed-out users and students: explains access and offers the demo admin. */
export function AdminAccessGate(): React.ReactElement {
  const { refreshAuth, toast } = useApp();
  const [signingIn, setSigningIn] = useState(false);

  const signInAsDemoAdmin = async (): Promise<void> => {
    setSigningIn(true);
    try {
      await apiFetch(DEMO_LOGIN_URL, { method: "POST", json: { persona: ADMIN_DEMO_PERSONA } });
      await refreshAuth();
      toast({ type: "success", title: "Signed in as Officer Elena Vance (Admin)" });
    } catch (err) {
      toast({ type: "error", title: "Demo sign-in failed", description: getErrorMessage(err) });
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-8">
      <h1 className="sr-only">Staff &amp; Admin Dashboard</h1>
      <EmptyState
        icon={<Shield className="h-7 w-7" />}
        title="Campus Staff & Admin Access Required"
        description="Sign in with a Staff or Administrator account to moderate reports, review disputed claims, and inspect audit trails."
        action={
          DEMO_MODE_ENABLED && (
            <GradientButton
              onClick={() => void signInAsDemoAdmin()}
              disabled={signingIn}
              aria-busy={signingIn}
            >
              {signingIn ? "Signing in…" : "Switch to Demo Admin (Officer Elena Vance)"}
            </GradientButton>
          )
        }
      />
    </div>
  );
}
