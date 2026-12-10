"use client";

import { useCallback, useEffect, useState, type SetStateAction } from "react";
import { ApiClientError, apiFetch, getErrorMessage } from "@/lib/api-client";

interface ResourceState<T> {
  data: T | null;
  error: string;
  /** HTTP status of the last failure (0 = network error), `null` on success. */
  errorStatus: number | null;
  /** URL of the last completed request (success or failure). */
  settledUrl: string | null;
}

export interface ApiResource<T> {
  data: T | null;
  /** User-facing message from the last failed request, empty when none. */
  error: string;
  errorStatus: number | null;
  /** True until the first response for the current URL arrives. */
  loading: boolean;
  /** True while a newer request than the displayed data is in flight. */
  refreshing: boolean;
  /** Re-fetches the current URL, keeping existing data visible meanwhile. */
  reload: () => void;
  /** Local (e.g. optimistic) update of the cached data. */
  setData: (update: SetStateAction<T | null>) => void;
}

const INITIAL_STATE = { data: null, error: "", errorStatus: null, settledUrl: null };

/**
 * Loads JSON from an app API route with `apiFetch`, aborting stale requests
 * when the URL changes or the component unmounts. Pass `null` to skip
 * fetching (e.g. while signed out). Errors are kept as user-facing messages
 * so callers can render them instead of failing silently.
 */
export function useApiResource<T>(url: string | null): ApiResource<T> {
  const [state, setState] = useState<ResourceState<T>>(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    apiFetch<T>(url, { signal: controller.signal }).then(
      (data) => setState({ data, error: "", errorStatus: null, settledUrl: url }),
      (err: unknown) => {
        if (controller.signal.aborted) return;
        setState((prev) => ({
          ...prev,
          error: getErrorMessage(err),
          errorStatus: err instanceof ApiClientError ? err.status : 0,
          settledUrl: url,
        }));
      }
    );
    return () => controller.abort();
  }, [url, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const setData = useCallback((update: SetStateAction<T | null>) => {
    setState((prev) => ({
      ...prev,
      data:
        typeof update === "function"
          ? (update as (previous: T | null) => T | null)(prev.data)
          : update,
    }));
  }, []);

  return {
    data: state.data,
    error: state.error,
    errorStatus: state.errorStatus,
    loading: url !== null && state.settledUrl === null,
    refreshing: url !== null && state.settledUrl !== null && state.settledUrl !== url,
    reload,
    setData,
  };
}
