"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GlassCard, GradientButton } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to generate reset token");
      return;
    }
    setMessage(data.message);
    if (data.demoResetToken) {
      setDemoToken(data.demoResetToken);
    }
  }

  async function handleApplyReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: demoToken, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not reset password");
      return;
    }
    setDone(true);
    setMessage(data.message);
  }

  return (
    <AppShell showSidebar={false}>
      <div className="max-w-md mx-auto py-8">
        <GlassCard className="p-6 sm:p-8 space-y-5">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>

          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Reset Password</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your campus email. In Demo Mode, your reset token is previewed
              safely so you can test the complete flow.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {!demoToken && !done && (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maya.lin@campus.edu"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
              <GradientButton type="submit" className="w-full">
                Send Reset Link
              </GradientButton>
            </form>
          )}

          {demoToken && !done && (
            <form onSubmit={handleApplyReset} className="space-y-4">
              <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 p-3 text-xs">
                <span className="font-semibold text-violet-300">
                  Simulated Email Token:
                </span>{" "}
                <code className="break-all text-cyan-300">{demoToken}</code>
              </div>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
              <GradientButton type="submit" className="w-full">
                Update Password
              </GradientButton>
            </form>
          )}

          {done && (
            <Link href="/auth/login" className="block">
              <GradientButton className="w-full">Continue to Sign In</GradientButton>
            </Link>
          )}
        </GlassCard>
      </div>
    </AppShell>
  );
}
