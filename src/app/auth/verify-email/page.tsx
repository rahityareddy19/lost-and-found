"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GlassCard, GradientButton, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";

function VerifyEmailInner() {
  const params = useSearchParams();
  const initialToken = params.get("token") || "";
  const { refreshAuth, toast } = useApp();
  const [token, setToken] = useState(initialToken);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleVerify() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed");
        return;
      }
      setVerified(true);
      await refreshAuth();
      toast({ type: "success", title: "Campus email verified!" });
    } catch {
      setError("Network error verifying email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlassCard className="p-6 sm:p-8 space-y-5 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
        {verified ? (
          <CheckCircle2 className="h-7 w-7 text-emerald-400" />
        ) : (
          <MailCheck className="h-7 w-7" />
        )}
      </div>

      <h1 className="text-2xl font-bold">
        {verified ? "Email Verified!" : "Verify Your Campus Email"}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {verified
          ? "Your campus identity is confirmed. You can now submit reports and verify ownership."
          : "Click below to confirm your simulated email verification token."}
      </p>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
          {error}
        </div>
      )}

      {!verified ? (
        <div className="space-y-3">
          <input
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Verification token (optional if signed in)"
            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm text-center"
          />
          <GradientButton
            onClick={handleVerify}
            disabled={loading}
            className="w-full"
          >
            {loading ? "Verifying..." : "Confirm Verification"}
          </GradientButton>
        </div>
      ) : (
        <Link href="/dashboard" className="block">
          <GradientButton className="w-full">Go to Dashboard</GradientButton>
        </Link>
      )}

      <Link href="/dashboard" className="inline-block">
        <SecondaryButton className="text-xs">Skip to Dashboard</SecondaryButton>
      </Link>
    </GlassCard>
  );
}

export default function VerifyEmailPage() {
  return (
    <AppShell showSidebar={false}>
      <div className="max-w-md mx-auto py-8">
        <Suspense fallback={<GlassCard className="p-8 text-center">Loading...</GlassCard>}>
          <VerifyEmailInner />
        </Suspense>
      </div>
    </AppShell>
  );
}
