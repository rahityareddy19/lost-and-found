"use client";

import React, { useLayoutEffect } from "react";
import "./globals.css";
import { ErrorFallback } from "@/components/error-fallback";
import { applyTheme, readStoredTheme } from "@/lib/theme";

/**
 * Last-resort boundary for errors thrown by the root layout. It replaces the
 * whole document, so it renders its own <html>/<body>, imports global styles
 * and re-applies the user's saved theme.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}): React.ReactElement {
  useLayoutEffect(() => {
    applyTheme(readStoredTheme());
  }, []);

  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <title>Something went wrong | Lost &amp; Found Detective</title>
        <ErrorFallback error={error} retry={retry} />
      </body>
    </html>
  );
}
