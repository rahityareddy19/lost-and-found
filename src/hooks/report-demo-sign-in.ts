"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import type { DemoPersona } from "@/components/report/report-types";
import { useToast } from "@/components/toast-provider";
import { apiFetch, getErrorMessage } from "@/lib/api-client";

/** One-click sign-in as a seeded demo persona, with success/error toasts. */
export function useDemoSignIn(persona: DemoPersona): {
  signIn: () => Promise<void>;
  signingIn: boolean;
} {
  const { refreshAuth } = useAuth();
  const { toast } = useToast();
  const [signingIn, setSigningIn] = useState(false);
  const { id, signedInAs } = persona;

  const signIn = useCallback(async () => {
    setSigningIn(true);
    try {
      await apiFetch<unknown>("/api/auth/demo-login", {
        method: "POST",
        json: { persona: id },
      });
      await refreshAuth();
      toast({ type: "success", title: `Signed in as ${signedInAs}` });
    } catch (err) {
      toast({
        type: "error",
        title: "Demo sign-in failed",
        description: getErrorMessage(err),
      });
    } finally {
      setSigningIn(false);
    }
  }, [id, signedInAs, refreshAuth, toast]);

  return { signIn, signingIn };
}
