"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { GlassCard, GradientButton, SecondaryButton } from "@/components/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <GlassCard className="max-w-md w-full p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold">Something went wrong</h2>
        <p className="text-xs text-slate-400">
          {error.message || "An unexpected error occurred."}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <GradientButton onClick={reset}>Try Again</GradientButton>
          <Link href="/">
            <SecondaryButton>Return Home</SecondaryButton>
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}
