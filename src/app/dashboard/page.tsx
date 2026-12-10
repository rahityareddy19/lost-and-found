"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Compass,
  FilePlus2,
  PackageCheck,
  SearchCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface DashboardData {
  summary: {
    activeLost: number;
    foundReports: number;
    potentialMatches: number;
    successfulRecoveries: number;
  };
  recentReports: Array<{
    id: string;
    type: "LOST" | "FOUND";
    reportCode: string;
    title: string;
    category: string;
    publicAreaLabel: string;
    status: string;
    createdAt: string;
    images: Array<{ url: string }>;
  }>;
  matchAlerts: Array<{
    id: string;
    overallScore: number;
    confidenceLabel: string;
    status: string;
    reasons: string[];
    lostTitle: string;
    foundTitle: string;
    isUserOwner: boolean;
  }>;
  recoveryCases: Array<{
    id: string;
    caseCode: string;
    stage: string;
    handoverLocation: string | null;
    match: {
      lostReport: { title: string };
      foundReport: { title: string };
    };
  }>;
  aiActivity: Array<{
    id: string;
    agentName: string | null;
    summary: string;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const { user, authLoading, refreshAuth, toast } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      if (user) {
        loadDashboard();
      } else {
        setLoading(false);
      }
    }
  }, [authLoading, user, loadDashboard]);

  async function quickDemo(persona: string) {
    const res = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona }),
    });
    if (res.ok) {
      await refreshAuth();
      toast({ type: "success", title: "Demo session started!" });
    }
  }

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="space-y-6">
          <div className="h-10 w-64 rounded-xl bg-white/10 animate-pulse" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto py-8">
          <EmptyState
            icon={<UserCheck className="h-7 w-7" />}
            title="Sign in to view your personal dashboard"
            description="Launch a preloaded Demo Student account instantly, or sign in with your campus credentials."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <GradientButton onClick={() => quickDemo("maya")}>
                  Demo as Maya (Lost Laptop)
                </GradientButton>
                <SecondaryButton onClick={() => quickDemo("alex")}>
                  Demo as Alex (Finder)
                </SecondaryButton>
                <Link href="/auth/login">
                  <SecondaryButton>All Login Options</SecondaryButton>
                </Link>
              </div>
            }
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Greeting + Quick Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-400">
              {user.institution?.name || "Campus Recovery Workspace"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Monitor your active items, AI-assisted matches, and recovery steps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/report/lost">
              <GradientButton>
                <FilePlus2 className="h-4 w-4" /> Report Lost Item
              </GradientButton>
            </Link>
            <Link href="/report/found">
              <SecondaryButton>
                <SearchCheck className="h-4 w-4 text-cyan-400" /> Report Found Item
              </SecondaryButton>
            </Link>
            <Link href="/browse">
              <SecondaryButton>
                <Compass className="h-4 w-4" /> Browse Items
              </SecondaryButton>
            </Link>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Active Lost Reports",
              value: data?.summary.activeLost ?? 0,
              accent: "text-rose-400",
              border: "border-rose-500/25",
            },
            {
              label: "Found Reports",
              value: data?.summary.foundReports ?? 0,
              accent: "text-cyan-400",
              border: "border-cyan-500/25",
            },
            {
              label: "Potential Matches",
              value: data?.summary.potentialMatches ?? 0,
              accent: "text-violet-400",
              border: "border-violet-500/25",
            },
            {
              label: "Successful Recoveries",
              value: data?.summary.successfulRecoveries ?? 0,
              accent: "text-emerald-400",
              border: "border-emerald-500/25",
            },
          ].map((c) => (
            <GlassCard key={c.label} className={c.border}>
              <p className={`text-3xl font-extrabold ${c.accent}`}>{c.value}</p>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1">
                {c.label}
              </p>
            </GlassCard>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left 8 cols: Match Alerts + Recent Reports + Recovery Progress */}
          <div className="lg:col-span-8 space-y-6">
            {/* Match Alerts */}
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-pink-400" />
                  AI-Assisted Match Alerts
                </h2>
                <Link
                  href="/matches"
                  className="text-xs font-semibold text-violet-400 hover:underline inline-flex items-center gap-1"
                >
                  Open Match Center <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data?.matchAlerts.length ? (
                <div className="space-y-3">
                  {data.matchAlerts.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full gradient-brand px-2.5 py-0.5 text-xs font-bold text-white">
                            {m.overallScore}% AI-Assisted
                          </span>
                          <StatusBadge status={m.confidenceLabel} />
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="text-sm font-semibold">
                          {m.lostTitle} ↔ {m.foundTitle}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {m.reasons.slice(0, 3).join(" · ")}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {m.isUserOwner && m.status !== "VERIFIED" && m.status !== "RECOVERED" ? (
                          <Link href={`/verify/${m.id}`}>
                            <GradientButton className="text-xs px-3 py-2">
                              Verify Ownership
                            </GradientButton>
                          </Link>
                        ) : (
                          <Link href="/matches">
                            <SecondaryButton className="text-xs px-3 py-2">
                              Inspect Match
                            </SecondaryButton>
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No match alerts yet. Matching Agent continues scanning automatically.
                </p>
              )}
            </GlassCard>

            {/* Recent Reports */}
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Your Recent Reports</h2>
                <Link href="/browse" className="text-xs font-semibold text-violet-400 hover:underline">
                  View Marketplace
                </Link>
              </div>
              {data?.recentReports.length ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.recentReports.map((r) => (
                    <Link
                      key={r.id}
                      href={`/items/${r.id}`}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-3 flex items-center gap-3 hover:border-violet-400/50 transition"
                    >
                      <img
                        src={r.images[0]?.url || "/demo-items/backpack.svg"}
                        alt={r.title}
                        className="h-14 w-14 rounded-xl object-cover shrink-0 bg-slate-900"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={r.type} />
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-sm font-semibold truncate">{r.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {r.publicAreaLabel}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  You haven&apos;t submitted any lost or found reports yet.
                </p>
              )}
            </GlassCard>

            {/* Recovery Progress Timeline */}
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <PackageCheck className="h-5 w-5 text-emerald-400" />
                  Recovery Progress Timeline
                </h2>
                <Link href="/recovery" className="text-xs font-semibold text-violet-400 hover:underline">
                  Manage Handovers
                </Link>
              </div>
              {data?.recoveryCases.length ? (
                <div className="space-y-3">
                  {data.recoveryCases.map((rc) => (
                    <Link
                      key={rc.id}
                      href="/recovery"
                      className="block rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 hover:border-emerald-400/40 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-emerald-400">
                          {rc.caseCode}
                        </span>
                        <StatusBadge status={rc.stage} />
                      </div>
                      <p className="text-sm font-semibold mt-1">
                        {rc.match.lostReport.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Safe Hub: {rc.handoverLocation || "Campus Security Desk"}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No active recovery cases yet.
                </p>
              )}
            </GlassCard>
          </div>

          {/* Right 4 cols: AI Activity Feed */}
          <div className="lg:col-span-4 space-y-6">
            <GlassCard className="space-y-4 border-violet-500/25">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-violet-400" />
                <h2 className="text-lg font-bold">AI Agent Activity</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time log of Intake, Image, Matching, Verification, Notification,
                and Safety agents.
              </p>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {data?.aiActivity.map((log) => (
                  <div
                    key={log.id}
                    className="relative pl-4 border-l-2 border-violet-500/35 space-y-1"
                  >
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-pink-400" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                        {(log.agentName || "AGENT").replace(/_/g, " ")}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatRelativeTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {log.summary}
                    </p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
