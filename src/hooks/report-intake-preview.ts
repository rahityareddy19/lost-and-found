"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { IntakePreview } from "@/components/report/report-types";
import { apiFetch } from "@/lib/api-client";

/** Only the item fields the Intake Agent reads; private notes never leave the form. */
export interface IntakePreviewInput {
  title: string;
  category: string;
  description: string;
  brand: string;
  model: string;
  color: string;
  distinctiveMarks: string;
}

export type IntakePreviewStatus = "idle" | "loading" | "ready" | "error";

export interface IntakePreviewState {
  preview: IntakePreview | null;
  status: IntakePreviewStatus;
  /** Requests a fresh analysis; skipped when the input is empty or unchanged. */
  requestPreview: (input: IntakePreviewInput) => void;
}

/**
 * Live Intake Agent preview for the lost-item wizard. Repeated requests for
 * identical input are skipped and superseded requests are aborted, so blurring
 * fields does not spend the intake rate-limit budget.
 */
export function useIntakePreview(): IntakePreviewState {
  const [preview, setPreview] = useState<IntakePreview | null>(null);
  const [status, setStatus] = useState<IntakePreviewStatus>("idle");
  const lastRequestKey = useRef("");
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  const requestPreview = useCallback((input: IntakePreviewInput) => {
    if (!input.title.trim() && !input.description.trim()) return;
    const key = JSON.stringify(input);
    if (key === lastRequestKey.current) return;
    lastRequestKey.current = key;

    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setStatus("loading");

    apiFetch<IntakePreview>("/api/agents/intake", {
      method: "POST",
      json: input,
      signal: controller.signal,
    })
      .then((result) => {
        setPreview(result);
        setStatus("ready");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        // Allow the same input to be retried, and tell the user the preview failed.
        lastRequestKey.current = "";
        setStatus("error");
      });
  }, []);

  return { preview, status, requestPreview };
}
