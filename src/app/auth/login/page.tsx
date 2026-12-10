"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  Lock,
  Mail,
  Shield,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GlassCard, GradientButton, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";

const DEMO_PERSONAS = [
  {
    id: "maya",
    name: "Maya Lin (Student)",
    email: "maya.lin@campus.edu",
    badge: "Lost Laptop & Headphones",
    role: "STUDENT",
  },
  {
    id: "alex",
    name: "Alex Rivera (Finder)",
    email: "alex.rivera@campus.edu",
    badge: "Found Laptop & Wallet",
    role: "STUDENT",
  },
  {
    id: "jordan",
    name: "Jordan Patel (Student)",
    email: "jordan.patel@campus.edu",
    badge: "Lost ID Card & Found Bottle",
    role: "STUDENT",
  },
  {
    id: "admin",
    name: "Officer Elena Vance",
    email: "admin@campus.edu",
    badge: "Campus Safety Admin",
    role: "ADMIN",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      await refreshAuth();
      toast({ type: "success", title: `Welcome back, ${data.user.name}` });
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(persona: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Demo sign in failed");
        return;
      }
      await refreshAuth();
      toast({
        type: "success",
        title: `Signed in as ${data.user.name}`,
        description: "Demo Mode active with preloaded campus cases.",
      });
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch {
      setError("Unable to start demo session.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell showSidebar={false}>
      <div className="max-w-5xl mx-auto py-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Login Form */}
        <GlassCard className="lg:col-span-7 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400">
              <Sparkles className="h-3.5 w-3.5" /> Campus Account Access
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold">Sign in to Detective</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Track reports, answer ownership verifications, and message safely.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Campus Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@campus.edu"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Password
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-violet-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </div>

            <GradientButton type="submit" disabled={loading} className="w-full py-3">
              {loading ? "Signing in..." : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </GradientButton>
          </form>

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white dark:bg-[#11152b] px-3 text-slate-400">
                Or continue with
              </span>
            </div>
          </div>

          <SecondaryButton
            type="button"
            disabled={loading}
            onClick={() => handleDemoLogin("maya")}
            className="w-full"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
              />
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.6 0 12s.6 3.7 1.6 5.6l3.7-2.9z"
              />
              <path
                fill="#34A853"
                d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"
              />
            </svg>
            Google Campus SSO (Demo Instant Login)
          </SecondaryButton>

          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            New to campus?{" "}
            <Link
              href="/auth/signup"
              className="font-semibold text-violet-400 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </GlassCard>

        {/* Demo Mode Credentials Panel */}
        <GlassCard className="lg:col-span-5 p-6 space-y-4 border-cyan-500/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-cyan-400" />
              <h2 className="text-lg font-bold">Instant Demo Accounts</h2>
            </div>
            <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 px-2.5 py-0.5 text-[11px] font-semibold">
              1-Click Sign In
            </span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Use any preloaded persona below to explore lost/found reports, AI
            match breakdowns, ownership verification, messaging, and admin tools.
          </p>

          <div className="space-y-2.5">
            {DEMO_PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(p.id)}
                className="w-full text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/[0.04] hover:border-violet-400/50 hover:bg-violet-500/10 p-3.5 transition flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {p.role === "ADMIN" ? (
                      <Shield className="h-4 w-4 text-amber-400 shrink-0" />
                    ) : (
                      <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    )}
                    <p className="text-sm font-semibold truncate">{p.name}</p>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {p.email} · {p.badge}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-slate-900/50 border border-white/10 p-3 text-[11px] text-slate-300 space-y-1">
            <p className="font-semibold text-slate-200">Manual Demo Passwords:</p>
            <p>
              Students: <code className="text-cyan-300">DemoPass123!</code>
            </p>
            <p>
              Admin Staff: <code className="text-amber-300">AdminPass123!</code>
            </p>
          </div>
        </GlassCard>
      </div>
    </AppShell>
  );
}
