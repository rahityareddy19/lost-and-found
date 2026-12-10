"use client";

import React from "react";
import { ErrorFallback } from "@/components/error-fallback";

/**
 * Route-level error boundary. Shows a generic message plus the error digest
 * (never `error.message`) and lets the user retry the failed segment.
 */
export default function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}): React.ReactElement {
  return <ErrorFallback error={error} retry={retry} />;
}
