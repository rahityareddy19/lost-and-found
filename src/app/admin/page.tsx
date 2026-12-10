"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  Link2,
  MapPinPlus,
  Search,
  Shield,
  ShieldAlert,
  Users,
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
import { formatDateTime, formatRelativeTime } from "@/lib/utils";

interface AdminOverview {
  kpis: {
    totalReports: number;
    openCases: number;
    successfulRecoveries: number;
    pendingClaims: number;
    suspiciousActivity: number;
    matchAccuracy: number;
  };
  charts: {
    reportsByCategory: Array<{ category: string; lost: number; found: number }>;
    reportsByLocation: Array<{ location: string; count: number }>;
    recoveryTrends: Array<{ week: string; matched: number; recovered: number }>;
  };
  reports: Array<{
    id: string;
    type: "LOST" | "FOUND";
    reportCode: string;
    title: string;
    category: string;
    status: string;
    moderationStatus: string;
    locationName: string;
    reporterName: string;
    createdAt: string;
  }>;
  pendingAttempts: Array<{
    id: string;
    score: number;
    outcome: string;
    aiEvaluation: string;
    answersJson: string;
    createdAt: string;
    claimant: { name: string; email: string };
    match: {
      lostReport: { title: string; reportCode: string };
      foundReport: {
        title: string;
        reportCode: string;
        privateVerification: string;
      };
    };
  }>;
  flags: Array<{
    id: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    reporter: { name: string };
    lostReport: { title: string; reportCode: string } | null;
    foundReport: { title: string; reportCode: string } | null;
  }>;
  locations: Array<{
    id: string;
    name: string;
    buildingCode: string | null;
    zone: string;
    isSafeHub: boolean;
    isActive: boolean;
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isSuspended: boolean;
    isDemo: boolean;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    agentName: string | null;
    action: string;
    summary: string;
    createdAt: string;
  }>;
}

const ADMIN_TABS = [
  { id: "reports", label: "Reports & Manual Link" },
  { id: "claims", label: "Manual Claims Review" },
  { id: "flags", label: "Safety & Flags" },
  { id: "locations", label: "Campus Locations" },
  { id: "users", label: "Users & Roles" },
  { id: "audit", label: "Audit Logs" },
] as const;

export default function AdminDashboardPage() {
  const { user, authLoading, refreshAuth, toast } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] =
    useState<(typeof ADMIN_TABS)[number]["id"]>("reports");
  const [reportFilter, setReportFilter] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  // Manual link & new location state
  const [manualLostId, setManualLostId] = useState("");
  const [manualFoundId, setManualFoundId] = useState("");
  const [newLoc, setNewLoc] = useState({
    name: "",
    zone: "North Quad",
    buildingCode: "",
    isSafeHub: true,
  });

  const isStaffOrAdmin = user?.role === "ADMIN" || user?.role === "STAFF";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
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
    if (!authLoading && isStaffOrAdmin) load();
    else if (!authLoading) setLoading(false);
  }, [authLoading, isStaffOrAdmin, load]);

  async function loginAsAdminDemo() {
    const res = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona: "admin" }),
    });
    if (res.ok) {
      await refreshAuth();
      toast({ type: "success", title: "Signed in as Officer Elena Vance (Admin)" });
    }
  }

  async function runAdminAction(payload: Record<string, unknown>, message: string) {
    const res = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: d.error || "Action failed" });
      return;
    }
    toast({ type: "success", title: message });
    load();
  }

  const filteredReports = useMemo(() => {
    if (!data) return [];
    const q = reportFilter.trim().toLowerCase();
    return data.reports.filter(
      (r) =>
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.reportCode.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.locationName.toLowerCase().includes(q)
    );
  }, [data, reportFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  const pagedReports = filteredReports.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  if (!isStaffOrAdmin) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto py-8">
          <EmptyState
            icon={<Shield className="h-7 w-7 text-amber-400" />}
            title="Campus Staff & Admin Access Required"
            description="Sign in with a Staff or Administrator account to moderate reports, review disputed claims, and inspect audit trails."
            action={
              <GradientButton onClick={loginAsAdminDemo}>
                Switch to Demo Admin (Officer Elena Vance)
              </GradientButton>
            }
          />
        </div>
      </AppShell>
    );
  }

  if (!data) return null;

  const lostOptions = data.reports.filter((r) => r.type === "LOST");
  const foundOptions = data.reports.filter((r) => r.type === "FOUND");

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <Shield className="h-4 w-4" /> Campus Safety Operations Console
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
              Staff &amp; Admin Dashboard
            </h1>
          </div>
          <a href="/api/admin/export" download>
            <SecondaryButton className="text-xs">
              <Download className="h-4 w-4 text-cyan-400" /> Export Reports CSV
            </SecondaryButton>
          </a>
        </div>

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Total Reports", value: data.kpis.totalReports, color: "text-white" },
            { label: "Open Cases", value: data.kpis.openCases, color: "text-cyan-400" },
            {
              label: "Recoveries",
              value: data.kpis.successfulRecoveries,
              color: "text-emerald-400",
            },
            {
              label: "Pending Claims",
              value: data.kpis.pendingClaims,
              color: "text-amber-400",
            },
            {
              label: "Open Flags",
              value: data.kpis.suspiciousActivity,
              color: "text-rose-400",
            },
            {
              label: "Match Accuracy",
              value: `${data.kpis.matchAccuracy}%`,
              color: "text-violet-400",
            },
          ].map((k) => (
            <GlassCard key={k.label} className="p-4">
              <p className={`text-2xl font-extrabold ${k.color}`}>{k.value}</p>
              <p className="text-xs text-slate-400 mt-1">{k.label}</p>
            </GlassCard>
          ))}
        </div>

        {/* Recharts Analytics */}
        <div className="grid lg:grid-cols-3 gap-5">
          <GlassCard className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Reports by Category</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.reportsByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "rgba(255,255,255,0.15)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="lost" name="Lost" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="found" name="Found" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Reports by Campus Location</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.reportsByLocation}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="location" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "rgba(255,255,255,0.15)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" name="Reports" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Recovery Trends Over Time</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.charts.recoveryTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "rgba(255,255,255,0.15)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="matched"
                    name="AI Matches"
                    stroke="#ec4899"
                    strokeWidth={2.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="recovered"
                    name="Recovered"
                    stroke="#10b981"
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>

        {/* Management Tabs */}
        <div className="flex flex-wrap gap-2">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition ${
                tab === t.id
                  ? "gradient-brand text-white shadow"
                  : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
              }`}
            >
              {t.label}
              {t.id === "claims" && data.pendingAttempts.length > 0 && (
                <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] text-slate-950 font-bold">
                  {data.pendingAttempts.length}
                </span>
              )}
              {t.id === "flags" && data.kpis.suspiciousActivity > 0 && (
                <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white font-bold">
                  {data.kpis.suspiciousActivity}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab 1: Reports + Manual Match Connect */}
        {tab === "reports" && (
          <div className="space-y-5">
            <GlassCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Link2 className="h-4 w-4 text-cyan-400" /> Manually Connect a Lost
                &amp; Found Report
              </h3>
              <div className="grid md:grid-cols-3 gap-3">
                <select
                  value={manualLostId}
                  onChange={(e) => setManualLostId(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <option value="">Select Lost Report...</option>
                  {lostOptions.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.reportCode} — {l.title}
                    </option>
                  ))}
                </select>
                <select
                  value={manualFoundId}
                  onChange={(e) => setManualFoundId(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <option value="">Select Found Report...</option>
                  {foundOptions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.reportCode} — {f.title}
                    </option>
                  ))}
                </select>
                <GradientButton
                  type="button"
                  disabled={!manualLostId || !manualFoundId}
                  onClick={() =>
                    runAdminAction(
                      {
                        action: "manual_match",
                        lostReportId: manualLostId,
                        foundReportId: manualFoundId,
                      },
                      "Reports linked manually and owner notified!"
                    )
                  }
                  className="text-xs"
                >
                  Link Reports &amp; Alert Owner
                </GradientButton>
              </div>
            </GlassCard>

            <GlassCard className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-sm font-bold">All Campus Reports</h3>
                <div className="relative w-full sm:w-72">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="search"
                    value={reportFilter}
                    onChange={(e) => {
                      setReportFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Filter reports..."
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Title</th>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 pr-3">Moderation</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {pagedReports.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-mono text-violet-300">
                          {r.reportCode}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={r.type} />
                        </td>
                        <td className="py-2.5 pr-3 font-medium">
                          {r.title}
                          <span className="block text-[11px] text-slate-400">
                            {r.reporterName} · {formatDateTime(r.createdAt)}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">
                          {r.locationName}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={r.moderationStatus} />
                        </td>
                        <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: "moderate_report",
                                  reportType: r.type,
                                  reportId: r.id,
                                  moderationStatus: "APPROVED",
                                },
                                "Report approved"
                              )
                            }
                            className="rounded-lg bg-emerald-500/20 text-emerald-300 px-2 py-1 cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: "moderate_report",
                                  reportType: r.type,
                                  reportId: r.id,
                                  moderationStatus: "HIDDEN",
                                },
                                "Report hidden from public"
                              )
                            }
                            className="rounded-lg bg-amber-500/20 text-amber-300 px-2 py-1 cursor-pointer"
                          >
                            Hide
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: "moderate_report",
                                  reportType: r.type,
                                  reportId: r.id,
                                  moderationStatus: "ARCHIVED",
                                },
                                "Report archived"
                              )
                            }
                            className="rounded-lg bg-slate-500/20 text-slate-300 px-2 py-1 cursor-pointer"
                          >
                            Archive
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
                <span>
                  Page {page} of {totalPages} ({filteredReports.length} reports)
                </span>
                <div className="flex gap-2">
                  <SecondaryButton
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="text-xs py-1 px-3"
                  >
                    Prev
                  </SecondaryButton>
                  <SecondaryButton
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="text-xs py-1 px-3"
                  >
                    Next
                  </SecondaryButton>
                </div>
              </div>
            </GlassCard>
          </div>
        )}

        {/* Tab 2: Disputed / Manual Claims Review */}
        {tab === "claims" && (
          <div className="space-y-4">
            {data.pendingAttempts.length === 0 ? (
              <EmptyState
                icon={<Shield className="h-6 w-6" />}
                title="No pending manual verification reviews"
                description="Borderline verification attempts escalated by the Verification Agent appear here."
              />
            ) : (
              data.pendingAttempts.map((att) => (
                <GlassCard key={att.id} className="p-5 space-y-3 border-amber-500/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">
                        Claimant: {att.claimant.name} ({att.claimant.email})
                      </p>
                      <p className="text-xs text-slate-400">
                        Item: {att.match.foundReport.title} (
                        {att.match.foundReport.reportCode}) · AI Score:{" "}
                        {att.score}%
                      </p>
                    </div>
                    <StatusBadge status={att.outcome} />
                  </div>

                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                      <p className="font-semibold text-cyan-300 mb-1">
                        Claimant&apos;s Submitted Answers
                      </p>
                      <p className="text-slate-300 break-words">
                        {att.answersJson}
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3">
                      <p className="font-semibold text-amber-300 mb-1">
                        Finder&apos;s Sealed Verification Reference (Staff Only)
                      </p>
                      <p className="text-slate-200">
                        {att.match.foundReport.privateVerification}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <SecondaryButton
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          {
                            action: "review_claim",
                            attemptId: att.id,
                            decision: "REJECT",
                          },
                          "Claim declined"
                        )
                      }
                      className="text-xs text-rose-400 border-rose-500/30"
                    >
                      Decline Claim
                    </SecondaryButton>
                    <GradientButton
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          {
                            action: "review_claim",
                            attemptId: att.id,
                            decision: "APPROVE",
                          },
                          "Claim approved and recovery case opened!"
                        )
                      }
                      className="text-xs"
                    >
                      Approve Ownership &amp; Start Recovery
                    </GradientButton>
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Flags & Safety */}
        {tab === "flags" && (
          <div className="space-y-3">
            {data.flags.map((f) => (
              <GlassCard key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-rose-400" />
                    <span className="text-sm font-bold">{f.reason}</span>
                    <StatusBadge status={f.status} />
                  </div>
                  <p className="text-xs text-slate-300">
                    Target:{" "}
                    {f.lostReport?.title || f.foundReport?.title || "Report"} ·
                    Reported by {f.reporter.name} ({formatRelativeTime(f.createdAt)})
                  </p>
                  {f.details && (
                    <p className="text-xs text-slate-400">{f.details}</p>
                  )}
                </div>
                {f.status === "OPEN" && (
                  <div className="flex gap-2 shrink-0">
                    <SecondaryButton
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          {
                            action: "resolve_flag",
                            flagId: f.id,
                            flagStatus: "DISMISSED",
                          },
                          "Flag dismissed"
                        )
                      }
                      className="text-xs py-1.5 px-3"
                    >
                      Dismiss
                    </SecondaryButton>
                    <GradientButton
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          {
                            action: "resolve_flag",
                            flagId: f.id,
                            flagStatus: "ACTION_TAKEN",
                          },
                          "Safety action logged"
                        )
                      }
                      className="text-xs py-1.5 px-3"
                    >
                      Mark Resolved
                    </GradientButton>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        )}

        {/* Tab 4: Campus Locations */}
        {tab === "locations" && (
          <div className="space-y-4">
            <GlassCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <MapPinPlus className="h-4 w-4 text-emerald-400" /> Add Campus
                Location / Safe Hub
              </h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={newLoc.name}
                  onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })}
                  placeholder="Building / Hub name"
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newLoc.zone}
                  onChange={(e) => setNewLoc({ ...newLoc, zone: e.target.value })}
                  placeholder="Zone (e.g., North Quad)"
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newLoc.buildingCode}
                  onChange={(e) =>
                    setNewLoc({ ...newLoc, buildingCode: e.target.value })
                  }
                  placeholder="Code (e.g., BIO)"
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs"
                />
                <GradientButton
                  type="button"
                  disabled={!newLoc.name}
                  onClick={() => {
                    runAdminAction(
                      { action: "create_location", ...newLoc },
                      "Campus location added"
                    );
                    setNewLoc({
                      name: "",
                      zone: "North Quad",
                      buildingCode: "",
                      isSafeHub: true,
                    });
                  }}
                  className="text-xs"
                >
                  Add Location
                </GradientButton>
              </div>
            </GlassCard>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.locations.map((loc) => (
                <GlassCard key={loc.id} className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{loc.name}</p>
                    <p className="text-xs text-slate-400">
                      {loc.zone} {loc.buildingCode ? `· ${loc.buildingCode}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAdminAction(
                        {
                          action: "toggle_location",
                          locationId: loc.id,
                          isSafeHub: !loc.isSafeHub,
                        },
                        "Safe hub status updated"
                      )
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      loc.isSafeHub
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-white/10 text-slate-400"
                    }`}
                  >
                    {loc.isSafeHub ? "Safe Hub" : "Standard"}
                  </button>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Users & Roles */}
        {tab === "users" && (
          <GlassCard className="p-5 overflow-x-auto">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3">
              <Users className="h-4 w-4 text-violet-400" /> Campus Users &amp;
              Permissions
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-semibold">{u.name}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{u.email}</td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          runAdminAction(
                            {
                              action: "update_user",
                              userId: u.id,
                              role: e.target.value,
                            },
                            `Updated ${u.name}'s role`
                          )
                        }
                        className="rounded-lg border border-white/15 bg-slate-950/70 px-2 py-1 text-xs"
                      >
                        <option value="STUDENT">STUDENT</option>
                        <option value="STAFF">STAFF</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        status={u.isSuspended ? "SUSPENDED" : "ACTIVE"}
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(
                            {
                              action: "update_user",
                              userId: u.id,
                              isSuspended: !u.isSuspended,
                            },
                            u.isSuspended ? "User reinstated" : "User suspended"
                          )
                        }
                        className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-xs cursor-pointer"
                      >
                        {u.isSuspended ? "Reinstate" : "Suspend"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        )}

        {/* Tab 6: Audit Logs */}
        {tab === "audit" && (
          <GlassCard className="p-5 space-y-3">
            <h3 className="text-sm font-bold">
              System &amp; Agentic Workflow Audit Trail
            </h3>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-bold text-cyan-400 mr-2">
                      [{log.agentName || "SYSTEM"}]
                    </span>
                    <span className="text-slate-200">{log.summary}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </div>
    </AppShell>
  );
}
