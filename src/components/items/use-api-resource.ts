"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiClientError, apiFetch, getErrorMessage } from "@/lib/api-client";

interface ResourceSnapshot<T> {
  /** Request key (URL + reload counter) this snapshot answers. */
  key: string;
  data: T | null;
  error: string | null;
  errorStatus: number | null;
}

export interface ApiResource<T> {
  data: T | null;
  /** User-facing message of the last failed request, if any. */
  error: string | null;
  /** HTTP status of the last failed request (e.g. 401), if any. */
  errorStatus: number | null;
  /** True while the current URL has not produced a response yet. */
  loading: boolean;
  /** Re-fetches the current URL. */
  reload: () => void;
  /** Locally updates loaded data (e.g. after a mutation response). */
  mutate: (updater: (current: T) => T) => void;
}

export interface ApiResourceOptions {
  /** Delay before fetching, so rapid URL changes (typing) collapse into one request. */
  debounceMs?: number;
  /** Keep showing the previous response while a new one loads. */
  keepPreviousData?: boolean;
}

/**
 * Fetches a JSON resource with `apiFetch`, aborting stale requests when the
 * URL changes. Loading is derived from whether the latest response matches the
 * current request key, so no state is set synchronously inside the effect.
 * Pass `null` as the URL to skip fetching (e.g. while signed out).
 */
export function useApiResource<T>(
  url: string | null,
  { debounceMs = 0, keepPreviousData = false }: ApiResourceOptions = {}
): ApiResource<T> {
  const [reloadCount, setReloadCount] = useState(0);
  const [snapshot, setSnapshot] = useState<ResourceSnapshot<T> | null>(null);
  const key = url === null ? null : `${reloadCount}|${url}`;

  useEffect(() => {
    if (key === null || url === null) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiFetch<T>(url, { signal: controller.signal })
        .then((data) => {
          setSnapshot({ key, data, error: null, errorStatus: null });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setSnapshot({
            key,
            data: null,
            error: getErrorMessage(err),
            errorStatus: err instanceof ApiClientError ? err.status : null,
          });
        });
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, url, debounceMs]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  const mutate = useCallback((updater: (current: T) => T) => {
    setSnapshot((prev) =>
      prev && prev.data !== null ? { ...prev, data: updater(prev.data) } : prev
    );
  }, []);

  const current = snapshot !== null && snapshot.key === key ? snapshot : null;
  const staleData = keepPreviousData ? (snapshot?.data ?? null) : null;

  return {
    data: key === null ? null : current ? current.data : staleData,
    error: current?.error ?? null,
    errorStatus: current?.errorStatus ?? null,
    loading: key !== null && current === null,
    reload,
    mutate,
  };
}
