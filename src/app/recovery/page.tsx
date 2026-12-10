"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Star,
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

const RECOVERY_STAGES = [
  { id: "MATCH_IDENTIFIED", label: "Match Identified" },
  { id: "VERIFICATION_PENDING", label: "Verification Pending" },
  { id: "OWNERSHIP_VERIFIED", label: "Ownership Verified" },
  { id: "HANDOVER_ARRANGED", label: "Handover Arranged" },
  { id: "ITEM_RETURNED", label: "Item Returned" },
  { id: "CASE_CLOSED", label: "Case Closed" },
] as const;

interface RecoveryCaseRow {
  id: string;
  caseCode: string;
  ownerId: string;
  finderId: string;
  stage: string;
  handoverLocation: string | null;
  handoverTime: string | null;
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  rating: number | null;
  feedback: string | null;
  owner: { id: string; name: string };
  finder: { id: string; name: string };
  match: {
    id: string;
    lostReport: { id: string; title: string; reportCode: string };
    foundReport: {
      id: string;
      title: string;
      reportCode: string;
      custodyLocation: string;
    };
  };
}

interface SafeHub {
  id: string;
  name: string;
  zone: string;
}

export default function RecoveryPage() {
  const { user, authLoading, toast } = useApp();
  const [cases, setCases] = useState<RecoveryCaseRow[]>([]);
  const [safeHubs, setSafeHubs] = useState<SafeHub[]>([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState<
    Record<string, { location: string; time: string; rating: number; feedback: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/recovery", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setCases(d.cases ?? []);
        setSafeHubs(d.safeHubs ?? []);
        const init: typeof edits = {};
        for (const c of d.cases ?? []) {
          init[c.id] = {
            location: c.handoverLocation || d.safeHubs?.[0]?.name || "Main Campus Security Desk",
            time: c.handoverTime || "Tomorrow at 2:00 PM",
            rating: c.rating || 5,
            feedback: c.feedback || "",
          };
        }
        setEdits(init);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [authLoading, user, load]);

  async function updateCase(
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    const res = await fetch(`/api/recovery/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: d.error || "Update failed" });
      return;
    }
    toast({ type: "success", title: successMsg });
    load();
  }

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

  if (!user) {
    return (
      <AppShell>
        <EmptyState
          icon={<PackageCheck className="h-7 w-7" />}
          title="Sign in to coordinate recovery"
          description="Schedule safe campus handovers, confirm returns, and close cases."
          action={
            <Link href="/auth/login">
              <GradientButton>Sign In / Demo Login</GradientButton>
            </Link>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" /> Recovery Coordinator Agent
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
            Safe Recovery Coordination
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Always exchange items at staffed public Campus Safe Hubs with dual-party
            confirmation.
          </p>
        </div>

        {cases.length === 0 ? (
          <EmptyState
            icon={<PackageCheck className="h-7 w-7" />}
            title="No active recovery cases yet"
            description="Once ownership verification succeeds on a match, a guided recovery case opens here."
            action={
              <Link href="/matches">
                <GradientButton>View AI Match Center</GradientButton>
              </Link>
            }
          />
        ) : (
          <div className="space-y-6">
            {cases.map((rc) => {
              const stageIdx = RECOVERY_STAGES.findIndex((s) => s.id === rc.stage);
              const edit = edits[rc.id] || {
                location: rc.handoverLocation || "",
                time: rc.handoverTime || "",
                rating: 5,
                feedback: "",
              };
              const isOwner = rc.ownerId === user.id;
              const userConfirmed = isOwner ? rc.ownerConfirmed : rc.finderConfirmed;

              return (
                <GlassCard key={rc.id} className="p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-mono text-emerald-400">
                        {rc.caseCode}
                      </span>
                      <h2 className="text-lg font-bold">
                        {rc.match.lostReport.title}
                      </h2>
                      <p className="text-xs text-slate-400">
                        Owner: {rc.owner.name} · Finder: {rc.finder.name} · Custody:{" "}
                        {rc.match.foundReport.custodyLocation}
                      </p>
                    </div>
                    <StatusBadge status={rc.stage} />
                  </div>

                  {/* 6-Stage Visual Timeline */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {RECOVERY_STAGES.map((st, idx) => {
                      const done = idx <= stageIdx;
                      return (
                        <div
                          key={st.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            done
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-white/10 bg-white/[0.02] text-slate-500"
                          }`}
                        >
                          <span className="text-[10px] font-bold block">
                            Stage {idx + 1}
                          </span>
                          <span className="font-semibold">{st.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Handover Coordination Controls */}
                  {rc.stage !== "CASE_CLOSED" && (
                    <div className="grid md:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                        <p className="text-xs font-bold uppercase text-cyan-400 flex items-center gap-1.5">
                          <MapPin className="h-4 w-4" /> Schedule Safe Hub Handover
                        </p>
                        <select
                          value={edit.location}
                          onChange={(e) =>
                            setEdits({
                              ...edits,
                              [rc.id]: { ...edit, location: e.target.value },
                            })
                          }
                          className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs"
                        >
                          {safeHubs.map((h) => (
                            <option key={h.id} value={h.name}>
                              {h.name} ({h.zone} — Staffed Safe Hub)
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-2">
                          <CalendarClock className="h-4 w-4 text-slate-400 shrink-0" />
                          <input
                            type="text"
                            value={edit.time}
                            onChange={(e) =>
                              setEdits({
                                ...edits,
                                [rc.id]: { ...edit, time: e.target.value },
                              })
                            }
                            placeholder="Preferred time (e.g., Fri 2:00 PM)"
                            className="flex-1 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs"
                          />
                        </div>
                        <SecondaryButton
                          type="button"
                          onClick={() =>
                            updateCase(
                              rc.id,
                              {
                                handoverLocation: edit.location,
                                handoverTime: edit.time,
                              },
                              "Handover schedule updated"
                            )
                          }
                          className="w-full text-xs"
                        >
                          Save Safe Handover Plan
                        </SecondaryButton>
                      </div>

                      <div className="space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 flex flex-col justify-between">
                        <div className="space-y-2">
                          <p className="text-xs font-bold uppercase text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4" /> Dual-Party Return
                            Confirmation
                          </p>
                          <div className="flex gap-3 text-xs">
                            <span
                              className={
                                rc.ownerConfirmed
                                  ? "text-emerald-300 font-semibold"
                                  : "text-slate-400"
                              }
                            >
                              Owner: {rc.ownerConfirmed ? "Confirmed" : "Pending"}
                            </span>
                            <span
                              className={
                                rc.finderConfirmed
                                  ? "text-emerald-300 font-semibold"
                                  : "text-slate-400"
                              }
                            >
                              Finder: {rc.finderConfirmed ? "Confirmed" : "Pending"}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {!userConfirmed ? (
                            <GradientButton
                              type="button"
                              onClick={() =>
                                updateCase(
                                  rc.id,
                                  { confirmHandover: true },
                                  "Handover confirmation recorded!"
                                )
                              }
                              className="w-full text-xs"
                            >
                              Confirm Item Handed Over / Received
                            </GradientButton>
                          ) : (
                            <p className="text-xs text-emerald-300 font-semibold">
                              You confirmed handover! Waiting on other party or
                              rating.
                            </p>
                          )}

                          {rc.stage === "ITEM_RETURNED" && (
                            <div className="space-y-2 pt-2 border-t border-white/10">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() =>
                                      setEdits({
                                        ...edits,
                                        [rc.id]: { ...edit, rating: star },
                                      })
                                    }
                                    className="cursor-pointer"
                                  >
                                    <Star
                                      className={`h-4 w-4 ${
                                        star <= edit.rating
                                          ? "fill-amber-400 text-amber-400"
                                          : "text-slate-500"
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={edit.feedback}
                                onChange={(e) =>
                                  setEdits({
                                    ...edits,
                                    [rc.id]: { ...edit, feedback: e.target.value },
                                  })
                                }
                                placeholder="Rate your campus recovery experience..."
                                className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-1.5 text-xs"
                              />
                              <SecondaryButton
                                type="button"
                                onClick={() =>
                                  updateCase(
                                    rc.id,
                                    {
                                      rating: edit.rating,
                                      feedback: edit.feedback,
                                      stage: "CASE_CLOSED",
                                    },
                                    "Recovery case closed with rating!"
                                  )
                                }
                                className="w-full text-xs"
                              >
                                Submit Rating &amp; Close Case
                              </SecondaryButton>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {rc.stage === "CASE_CLOSED" && (
                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="text-emerald-300 font-semibold">
                        Returned safely at {rc.handoverLocation} · Rating:{" "}
                        {rc.rating ?? 5}/5 ★
                      </span>
                      {rc.feedback && (
                        <span className="text-slate-300 italic">
                          &ldquo;{rc.feedback}&rdquo;
                        </span>
                      )}
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
