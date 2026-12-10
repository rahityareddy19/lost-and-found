"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { CampusLocNode } from "@/components/campus-map";
import type { CampusMeta } from "@/components/report/report-types";
import { useToast } from "@/components/toast-provider";
import { apiFetch, getErrorMessage } from "@/lib/api-client";

export type CampusMetaStatus = "loading" | "ready" | "error";

interface MetaResponse {
  locations?: CampusLocNode[];
}

/** Formats a date as the browser-local `YYYY-MM-DD` value `<input type="date">` expects. */
export function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Loads campus locations from `/api/meta` once on mount. The current date is
 * read in the browser (never during prerender) and returned as `today`.
 * `onLoaded` lets the caller seed form defaults from the loaded data.
 */
export function useCampusMeta(
  onLoaded?: (meta: CampusMeta) => void
): CampusMeta & { status: CampusMetaStatus } {
  const { toast } = useToast();
  const [meta, setMeta] = useState<CampusMeta>({ locations: [], today: "" });
  const [status, setStatus] = useState<CampusMetaStatus>("loading");

  const handleLoaded = useEffectEvent((loaded: CampusMeta) => {
    setMeta(loaded);
    setStatus("ready");
    onLoaded?.(loaded);
  });

  const handleError = useEffectEvent((err: unknown) => {
    setStatus("error");
    toast({
      type: "error",
      title: "Could not load campus locations",
      description: getErrorMessage(err, "Refresh the page to try again."),
    });
  });

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<MetaResponse>("/api/meta", { signal: controller.signal })
      .then((data) => {
        handleLoaded({
          locations: data.locations ?? [],
          today: toDateInputValue(new Date()),
        });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) handleError(err);
      });
    return () => controller.abort();
  }, []);

  return { ...meta, status };
}
