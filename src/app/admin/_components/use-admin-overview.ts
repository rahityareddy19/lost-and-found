"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import type { AdminOverview } from "@/types/admin";

/** Staff console read-model endpoint. */
export const ADMIN_OVERVIEW_URL = "/api/admin/overview";

/** Return value of `useAdminOverview`. */
export interface AdminOverviewState {
  data: AdminOverview | null;
  loading: boolean;
  /** User-facing message of the last failed load, if any. */
  error: string | null;
  /** Re-fetches the overview (e.g. after an admin action). */
  reload: () => Promise<void>;
}

type LoadResult = { ok: true; data: AdminOverview } | { ok: false; error: string };

async function loadOverview(): Promise<LoadResult> {
  try {
    return { ok: true, data: await apiFetch<AdminOverview>(ADMIN_OVERVIEW_URL) };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, "Could not load the admin dashboard.") };
  }
}

/**
 * Loads the staff console read model on mount and exposes a `reload`.
 * Failures are surfaced as `error` instead of being swallowed, so the page
 * can render a retry affordance; a failed refresh keeps the last good data.
 */
export function useAdminOverview(): AdminOverviewState {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((result: LoadResult): void => {
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  const reload = useCallback(async (): Promise<void> => {
    apply(await loadOverview());
  }, [apply]);

  useEffect(() => {
    let active = true;
    void loadOverview().then((result) => {
      if (active) apply(result);
    });
    return () => {
      active = false;
    };
  }, [apply]);

  return { data, loading, error, reload };
}
