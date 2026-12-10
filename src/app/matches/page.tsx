"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  ConfirmDialog,
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { useApp } from "@/components/providers";
import { DEFAULT_MATCH_WEIGHTS, type MatchWeights } from "@/lib/agents/types";
import { formatDateTime } from "@/lib/utils";

interface MatchItem {
  id: string;
  overallScore: number;
  confidenceLabel: "STRONG" | "POSSIBLE" | "WEAK";
  imageScore: number;
  categoryScore: number;
  colorBrandScore: number;
  descriptionScore: number;
  timeScore: number;
  locationScore: number;
  distinctiveScore: number;
  reasons: string[];
  explanationSummary: string;
  status: string;
  canAct: boolean;
  isClaimant: boolean;
  lostReport: {
    id: string;
    reportCode: string;
    title: string;
    category: string;
    color: string | null;
    brand: string | null;
    publicAreaLabel: string;
    date: string;
    images: Array<{ url: string }>;
  };
  foundReport: {
    id: string;
    reportCode: string;
    title: string;
    category: string;
    color: string | null;
    brand: string | null;
    publicAreaLabel: string;
    custodyLocation: string | null;
    date: string;
    images: Array<{ url: string }>;
  };
  recoveryCase: { id: string; caseCode: string; stage: string } | null;
}

export default function MatchCenterPage() {
  const router = useRouter();
  const { user, toast } = useApp();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState<"mine" | "all">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showWeights, setShowWeights] = useState(false);
  const [weights, setWeights] = useState<MatchWeights>(DEFAULT_MATCH_WEIGHTS);
  const [rejectConfirmId, setRejectConfirmId] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matches?scope=${scope}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setMatches(data.matches ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  async function applyCustomWeights() {
    const res = await fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weights }),
    });
    if (res.ok) {
      const data = await res.json();
      const map = new Map<string, Partial<MatchItem>>(
        data.recalculated.map((r: MatchItem) => [r.id, r])
      );
      setMatches((prev) =>
        prev
          .map((m) => ({ ...m, ...(map.get(m.id) ?? {}) }))
          .sort((a, b) => b.overallScore - a.overallScore)
      );
      toast({
        type: "success",
        title: "AI-assisted weights recalculated",
        description: "Scores updated live across all 7 matching dimensions.",
      });
    }
  }

  async function handleMatchAction(
    matchId: string,
    action: "CONFIRM" | "REJECT" | "START_VERIFICATION" | "START_RECOVERY"
  ) {
    if (!user) {
      toast({ type: "info", title: "Sign in to act on matches" });
      router.push("/auth/login");
      return;
    }
    const res = await fetch(`/api/matches/${matchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: data.error || "Could not update match" });
      return;
    }
    if (data.redirectTo) {
      router.push(data.redirectTo);
      return;
    }
    toast({
      type: "success",
      title: action === "CONFIRM" ? "Match confirmed" : "Match rejected",
    });
    loadMatches();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400">
              <Sparkles className="h-4 w-4" /> Explainable Weighted Matching Engine
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
              AI Match Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <div className="inline-flex rounded-xl border border-white/15 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setScope("mine")}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    scope === "mine" ? "bg-violet-600 text-white" : "text-slate-400"
                  }`}
                >
                  My Matches
                </button>
                <button
                  type="button"
                  onClick={() => setScope("all")}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    scope === "all" ? "bg-violet-600 text-white" : "text-slate-400"
                  }`}
                >
                  All Campus
                </button>
              </div>
            )}
            <SecondaryButton
              type="button"
              onClick={() => setShowWeights((v) => !v)}
              className="text-xs"
            >
              <Sliders className="h-4 w-4" /> Tune Weights
            </SecondaryButton>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs">
          <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-300">
              AI-Assisted Suggestions Only — Not Proof of Ownership
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              Confidence scores combine visual similarity, category, brand/color,
              description, time, location, and distinctive attributes. Every
              match requires private ownership verification or campus staff
              review before recovery.
            </p>
          </div>
        </div>

        {/* Configurable Weights Drawer */}
        {showWeights && (
          <GlassCard className="p-5 space-y-4 border-violet-500/30">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                Configure Weighted Matching Formula
              </h2>
              <button
                type="button"
                onClick={() => setWeights(DEFAULT_MATCH_WEIGHTS)}
                className="text-xs text-cyan-400 hover:underline cursor-pointer"
              >
                Reset Defaults (30/15/15/15/10/10/5)
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {(
                [
                  ["image", "Image Similarity"],
                  ["category", "Category Match"],
                  ["colorBrand", "Color / Brand / Model"],
                  ["description", "Description Similarity"],
                  ["time", "Time Proximity"],
                  ["location", "Location Proximity"],
                  ["distinctive", "Distinctive Attributes"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="space-y-1 block">
                  <div className="flex justify-between font-semibold">
                    <span>{label}</span>
                    <span className="text-violet-400">{weights[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={weights[key]}
                    onChange={(e) =>
                      setWeights({ ...weights, [key]: Number(e.target.value) })
                    }
                    className="w-full accent-pink-500"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <GradientButton onClick={applyCustomWeights} className="text-xs">
                Recalculate Match Scores
              </GradientButton>
            </div>
          </GlassCard>
        )}

        {/* Matches List */}
        {loading ? (
          <div className="space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : matches.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-7 w-7" />}
            title="No potential matches in this view"
            description="Switch to All Campus matches or submit a new lost/found report for the Matching Agent to analyze."
            action={
              <SecondaryButton onClick={() => setScope("all")}>
                View All Campus Matches
              </SecondaryButton>
            }
          />
        ) : (
          <div className="space-y-5">
            {matches.map((m) => {
              const expanded = expandedId === m.id;
              return (
                <GlassCard key={m.id} className="p-5 space-y-4">
                  {/* Top Summary Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full gradient-brand px-3 py-1 text-xs font-bold text-white shadow">
                        {m.overallScore}% AI-Assisted Confidence
                      </span>
                      <StatusBadge
                        status={
                          m.confidenceLabel === "STRONG"
                            ? "Strong Match"
                            : m.confidenceLabel === "POSSIBLE"
                            ? "Possible Match"
                            : "Weak Match"
                        }
                      />
                      <StatusBadge status={m.status} />
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                    >
                      Why this match?
                      {expanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {/* Side-by-side Lost vs Found Comparison */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <Link
                      href={`/items/${m.lostReport.id}`}
                      className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3.5 flex gap-3.5 hover:border-rose-400/50 transition"
                    >
                      <img
                        src={m.lostReport.images[0]?.url || "/demo-items/backpack.svg"}
                        alt={m.lostReport.title}
                        className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-900"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <StatusBadge status="LOST" />
                          <span className="text-[11px] font-mono text-slate-400">
                            {m.lostReport.reportCode}
                          </span>
                        </div>
                        <h3 className="font-bold text-sm truncate">
                          {m.lostReport.title}
                        </h3>
                        <p className="text-xs text-slate-400 truncate">
                          {m.lostReport.publicAreaLabel}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(m.lostReport.date)} ·{" "}
                          {m.lostReport.color || "Any color"}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href={`/items/${m.foundReport.id}`}
                      className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-3.5 flex gap-3.5 hover:border-cyan-400/50 transition"
                    >
                      <img
                        src={m.foundReport.images[0]?.url || "/demo-items/backpack.svg"}
                        alt={m.foundReport.title}
                        className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-900"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <StatusBadge status="FOUND" />
                          <span className="text-[11px] font-mono text-slate-400">
                            {m.foundReport.reportCode}
                          </span>
                        </div>
                        <h3 className="font-bold text-sm truncate">
                          {m.foundReport.title}
                        </h3>
                        <p className="text-xs text-slate-400 truncate">
                          {m.foundReport.publicAreaLabel}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {m.foundReport.custodyLocation || "Safe custody"}
                        </p>
                      </div>
                    </Link>
                  </div>

                  {/* Explanation Chips */}
                  <div className="flex flex-wrap gap-2">
                    {m.reasons.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>

                  {/* Expandable 7-Factor Breakdown */}
                  {expanded && (
                    <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4 space-y-3">
                      <p className="text-xs text-slate-300">{m.explanationSummary}</p>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        {[
                          ["Image Similarity (30%)", m.imageScore],
                          ["Category Match (15%)", m.categoryScore],
                          ["Color & Brand (15%)", m.colorBrandScore],
                          ["Description (15%)", m.descriptionScore],
                          ["Time Proximity (10%)", m.timeScore],
                          ["Location Distance (10%)", m.locationScore],
                          ["Distinctive Traits (5%)", m.distinctiveScore],
                        ].map(([label, score]) => (
                          <div key={String(label)} className="space-y-1">
                            <div className="flex justify-between">
                              <span className="text-slate-400">{label}</span>
                              <span className="font-bold text-cyan-300">
                                {score}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full gradient-brand rounded-full"
                                style={{ width: `${Number(score)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
                    {m.status !== "REJECTED" && m.status !== "RECOVERED" && (
                      <>
                        {m.status === "PENDING" && (
                          <SecondaryButton
                            type="button"
                            onClick={() => handleMatchAction(m.id, "CONFIRM")}
                            className="text-xs"
                          >
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Confirm Potential Match
                          </SecondaryButton>
                        )}
                        <SecondaryButton
                          type="button"
                          onClick={() => setRejectConfirmId(m.id)}
                          className="text-xs text-rose-400 border-rose-500/25"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject Match
                        </SecondaryButton>
                        {m.status !== "VERIFIED" && (
                          <Link href={`/verify/${m.id}`}>
                            <GradientButton className="text-xs">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Answer Verification Questions
                            </GradientButton>
                          </Link>
                        )}
                        {m.status === "VERIFIED" && (
                          <GradientButton
                            type="button"
                            onClick={() =>
                              handleMatchAction(m.id, "START_RECOVERY")
                            }
                            className="text-xs"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Open Recovery Workflow
                          </GradientButton>
                        )}
                      </>
                    )}
                    {m.recoveryCase && (
                      <Link href="/recovery">
                        <SecondaryButton className="text-xs">
                          Recovery: {m.recoveryCase.caseCode}
                        </SecondaryButton>
                      </Link>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(rejectConfirmId)}
        title="Reject this potential match?"
        description="Rejecting tells the Matching Agent these two items are not the same. You can still browse or report again later."
        confirmLabel="Reject Match"
        destructive
        onCancel={() => setRejectConfirmId(null)}
        onConfirm={() => {
          if (rejectConfirmId) {
            handleMatchAction(rejectConfirmId, "REJECT");
          }
          setRejectConfirmId(null);
        }}
      />
    </AppShell>
  );
}
