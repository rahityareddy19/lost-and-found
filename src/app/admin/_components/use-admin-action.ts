"use client";

import { useCallback, useRef, useState } from "react";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import type { AdminActionRequest } from "@/lib/validation";
import type { AdminActionResponse } from "@/types/admin";

/** Endpoint that executes admin commands. */
export const ADMIN_ACTION_URL = "/api/admin/action";

/** Sends one admin command; resolves to true when it succeeded. */
export type RunAdminAction = (
  payload: AdminActionRequest,
  successMessage: string
) => Promise<boolean>;

/** Return value of `useAdminAction`. */
export interface AdminActionRunner {
  run: RunAdminAction;
  /** True while a command is in flight; action controls are disabled meanwhile. */
  busy: boolean;
}

/**
 * Posts admin commands, reports the outcome via toast (errors included —
 * nothing is silently swallowed) and refreshes the console on success.
 * Only one command runs at a time to prevent accidental double submits.
 */
export function useAdminAction(onSuccess: () => Promise<void>): AdminActionRunner {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const run = useCallback<RunAdminAction>(
    async (payload, successMessage) => {
      if (inFlight.current) return false;
      inFlight.current = true;
      setBusy(true);
      try {
        await apiFetch<AdminActionResponse>(ADMIN_ACTION_URL, { method: "POST", json: payload });
        toast({ type: "success", title: successMessage });
        await onSuccess();
        return true;
      } catch (err) {
        toast({ type: "error", title: "Action failed", description: getErrorMessage(err) });
        return false;
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [onSuccess, toast]
  );

  return { run, busy };
}
