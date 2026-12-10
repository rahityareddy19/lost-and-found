"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { ROLES } from "@/lib/constants";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import type { DemoPersona } from "@/components/auth/demo-personas";

interface SignInResponse {
  user: { name: string; role: string };
}

/** `pendingAction` value while the email/password form is submitting. */
export const PASSWORD_ACTION = "password";

export interface SignInController {
  /** Server or network error from the last attempt, empty when none. */
  error: string;
  /** Which action produced `error` (`PASSWORD_ACTION` or a persona id). */
  failedAction: string | null;
  /** `PASSWORD_ACTION`, a demo persona id, or `null` when idle. */
  pendingAction: string | null;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signInAsPersona: (persona: DemoPersona) => Promise<void>;
}

/**
 * Sign-in state machine shared by the credentials form and demo personas:
 * one request at a time, server errors surfaced verbatim, and a role-based
 * redirect on success.
 */
export function useSignIn(): SignInController {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [error, setError] = useState("");
  const [failedAction, setFailedAction] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const run = useCallback(
    async (
      action: string,
      request: () => Promise<SignInResponse>,
      successToast: (name: string) => { title: string; description?: string }
    ): Promise<void> => {
      setError("");
      setFailedAction(null);
      setPendingAction(action);
      try {
        const { user } = await request();
        await refreshAuth();
        toast({ type: "success", ...successToast(user.name) });
        // Keep `pendingAction` set so controls stay inert while navigating.
        router.push(user.role === ROLES.ADMIN ? "/admin" : "/dashboard");
      } catch (err) {
        setError(getErrorMessage(err, "Sign in failed. Please try again."));
        setFailedAction(action);
        setPendingAction(null);
      }
    },
    [refreshAuth, router, toast]
  );

  const signInWithPassword = useCallback(
    (email: string, password: string) =>
      run(
        PASSWORD_ACTION,
        () =>
          apiFetch<SignInResponse>("/api/auth/login", {
            method: "POST",
            json: { email, password },
          }),
        (name) => ({ title: `Welcome back, ${name}` })
      ),
    [run]
  );

  const signInAsPersona = useCallback(
    async (persona: DemoPersona): Promise<void> => {
      if (!DEMO_MODE_ENABLED) {
        setError("Demo sign-in is not available on this deployment.");
        setFailedAction(persona.id);
        return;
      }
      await run(
        persona.id,
        () =>
          apiFetch<SignInResponse>("/api/auth/demo-login", {
            method: "POST",
            json: { persona: persona.id },
          }),
        (name) => ({
          title: `Signed in as ${name}`,
          description: "Demo Mode active with preloaded campus cases.",
        })
      );
    },
    [run]
  );

  return { error, failedAction, pendingAction, signInWithPassword, signInAsPersona };
}
