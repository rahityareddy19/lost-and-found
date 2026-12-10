"use client";

import { useCallback, useState } from "react";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";

/** Preloaded demo personas offered on signed-out screens. */
export const DEMO_PERSONAS = [
  { id: "maya", label: "Demo as Maya (Lost Laptop)" },
  { id: "alex", label: "Demo as Alex (Finder)" },
] as const;
export type DemoPersona = (typeof DEMO_PERSONAS)[number]["id"];

export interface DemoLoginState {
  /** Resolves to `true` once the demo session is active. */
  startDemo: (persona: DemoPersona) => Promise<boolean>;
  /** Persona whose sign-in request is in flight, if any. */
  pendingPersona: DemoPersona | null;
}

/**
 * Starts a demo session for a persona and refreshes the auth context. The
 * demo-login API is disabled (404) when `NEXT_PUBLIC_DEMO_MODE="false"`, so the
 * request is skipped entirely in that case.
 */
export function useDemoLogin(): DemoLoginState {
  const { refreshAuth, toast } = useApp();
  const [pendingPersona, setPendingPersona] = useState<DemoPersona | null>(null);

  const startDemo = useCallback(
    async (persona: DemoPersona): Promise<boolean> => {
      if (!DEMO_MODE_ENABLED) return false;
      setPendingPersona(persona);
      try {
        await apiFetch<unknown>("/api/auth/demo-login", {
          method: "POST",
          json: { persona },
        });
        await refreshAuth();
        toast({ type: "success", title: "Demo session started!" });
        return true;
      } catch (err) {
        toast({
          type: "error",
          title: "Could not start demo session",
          description: getErrorMessage(err),
        });
        return false;
      } finally {
        setPendingPersona(null);
      }
    },
    [refreshAuth, toast]
  );

  return { startDemo, pendingPersona };
}
