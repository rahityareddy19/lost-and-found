"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Lock,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CampusMapSelector, type CampusLocNode } from "@/components/campus-map";
import { ImageUploader, type UploadedImageMeta } from "@/components/image-uploader";
import {
  GlassCard,
  GradientButton,
  SecondaryButton,
  StatusBadge,
} from "@/components/ui";
import { useApp } from "@/components/providers";
import { ITEM_CATEGORIES } from "@/lib/validation";

const STEPS = [
  "Found Item & Private Verification",
  "Date & Location Found",
  "Photos",
  "Custody & Handover",
];

export default function ReportFoundPage() {
  const { user, refreshAuth, toast } = useApp();
  const [step, setStep] = useState(0);
  const [locations, setLocations] = useState<CampusLocNode[]>([]);
  const [images, setImages] = useState<UploadedImageMeta[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedResult, setSubmittedResult] = useState<{
    report: { id: string; reportCode: string; title: string; aiSummary: string };
    matches: Array<{
      id: string;
      overallScore: number;
      confidenceLabel: string;
      lostReport: { id: string; title: string; publicAreaLabel: string };
    }>;
  } | null>(null);

  const [form, setForm] = useState({
    title: "",
    category: "Electronics",
    description: "",
    brand: "",
    model: "",
    color: "",
    visibleDetails: "",
    privateVerification: "",
    dateFound: "",
    timeFound: "5:00 PM",
    campusLocationId: "",
    locationDetails: "",
    custodyLocation: "With finder (stored safely)",
    handoverPreference: "Meet at Main Campus Security Desk or Student Union",
    canDeliverToSecurity: true,
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      dateFound: prev.dateFound || new Date().toISOString().slice(0, 10),
    }));
    fetch("/api/meta")
      .then((r) => r.json())
      .then((d) => {
        if (d.locations?.length) {
          setLocations(d.locations);
          setForm((prev) => ({
            ...prev,
            campusLocationId: prev.campusLocationId || d.locations[0].id,
          }));
        }
      })
      .catch(() => {});
  }, []);

  async function quickDemoSignIn() {
    const res = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona: "alex" }),
    });
    if (res.ok) {
      await refreshAuth();
      toast({ type: "success", title: "Signed in as Alex Rivera (Demo Finder)" });
    }
  }

  function validateStep(): boolean {
    setError("");
    if (step === 0) {
      if (form.title.trim().length < 3) {
        setError("Please enter a title for the found item.");
        return false;
      }
      if (form.description.trim().length < 10) {
        setError("Please enter a short public description (at least 10 chars).");
        return false;
      }
      if (form.privateVerification.trim().length < 6) {
        setError(
          "Please enter private ownership verification details (kept secret so only the real owner can claim it)."
        );
        return false;
      }
    }
    if (step === 1 && (!form.dateFound || !form.campusLocationId)) {
      setError("Please select the date and campus location found.");
      return false;
    }
    if (step === 3 && (!form.custodyLocation.trim() || !form.handoverPreference.trim())) {
      setError("Please provide custody location and handover preference.");
      return false;
    }
    return true;
  }

  async function handleSubmit() {
    if (!validateStep()) return;
    if (!user) {
      setError("Please sign in (or click Quick Demo Sign-In) before submitting.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/reports/found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, images }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit found item report.");
        return;
      }
      setSubmittedResult(data);
      toast({
        type: "success",
        title: `Found report ${data.report.reportCode} published!`,
        description: `Matching Agent found ${data.matches.length} possible lost report(s).`,
      });
    } catch {
      setError("Network error submitting report.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedResult) {
    return (
      <AppShell>
        <div className="max-w-3xl mx-auto py-4 space-y-6">
          <GlassCard className="p-6 sm:p-8 space-y-5 border-cyan-500/30">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-mono text-cyan-400">
                  Report ID: {submittedResult.report.reportCode}
                </p>
                <h1 className="text-2xl font-bold">Found Item Logged Safely</h1>
              </div>
            </div>

            <div className="rounded-2xl bg-violet-500/10 border border-violet-500/25 p-4 space-y-1.5 text-sm">
              <p className="font-semibold text-violet-300 flex items-center gap-2">
                <Bot className="h-4 w-4" /> AI Verification &amp; Matching Active
              </p>
              <p className="text-xs text-slate-300">{submittedResult.report.aiSummary}</p>
              <p className="text-xs text-emerald-300">
                Your private ownership verification details are sealed—only the
                Verification Agent uses them to challenge potential claimants.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-pink-400" />
                Possible Lost Reports Identified ({submittedResult.matches.length})
              </h2>
              {submittedResult.matches.length > 0 ? (
                <div className="space-y-2.5">
                  {submittedResult.matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full gradient-brand px-2.5 py-0.5 text-xs font-bold text-white">
                            {m.overallScore}% AI-Assisted
                          </span>
                          <StatusBadge status={m.confidenceLabel} />
                        </div>
                        <p className="font-semibold text-sm mt-1">
                          {m.lostReport.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {m.lostReport.publicAreaLabel}
                        </p>
                      </div>
                      <Link href="/matches">
                        <SecondaryButton className="text-xs">View Match</SecondaryButton>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No existing lost reports matched above threshold yet. The potential
                  owner will be alerted automatically if they submit a report.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href={`/items/${submittedResult.report.id}`}>
                <GradientButton>View Public Listing</GradientButton>
              </Link>
              <Link href="/dashboard">
                <SecondaryButton>Go to Dashboard</SecondaryButton>
              </Link>
            </div>
          </GlassCard>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
              <SearchCheck className="h-4 w-4" /> Step {step + 1} of {STEPS.length}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
              Report a Found Item
            </h1>
          </div>
          {!user && (
            <SecondaryButton onClick={quickDemoSignIn} className="text-xs">
              Quick Demo Sign-In (Alex)
            </SecondaryButton>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx < step && setStep(idx)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold text-left border transition ${
                idx === step
                  ? "gradient-brand text-white border-transparent shadow"
                  : idx < step
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 cursor-pointer"
                  : "border-slate-200 dark:border-white/10 text-slate-400"
              }`}
            >
              <span className="block text-[10px] opacity-80">Step {idx + 1}</span>
              <span className="truncate block">{label}</span>
            </button>
          ))}
        </div>

        <GlassCard className="p-6 sm:p-8 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
              {error}
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Found Item Title *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Apple MacBook Pro 14-inch or Brown Leather Wallet"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-4 py-2.5 text-sm"
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Color
                  </label>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="e.g., Black, Brown, Silver"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="e.g., Apple, Fossil, Hydro Flask"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Safe Visible Identifying Details (Public)
                  </label>
                  <input
                    type="text"
                    value={form.visibleDetails}
                    onChange={(e) =>
                      setForm({ ...form, visibleDetails: e.target.value })
                    }
                    placeholder="General outer traits only (avoid revealing secrets)"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Public Description *
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="General description without revealing hidden ownership details..."
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2">
                <label className="text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5">
                  <Lock className="h-4 w-4" /> Private Ownership Verification Details *
                  (NEVER shown publicly)
                </label>
                <p className="text-xs text-slate-300">
                  Enter hidden details only the true owner knows (e.g., sticker text,
                  initials inside wallet, lock screen wallpaper, cards inside).
                </p>
                <textarea
                  rows={2}
                  value={form.privateVerification}
                  onChange={(e) =>
                    setForm({ ...form, privateVerification: e.target.value })
                  }
                  placeholder="e.g., Orange fox sticker, Mt. Rainier lock screen, username mayalin"
                  className="w-full rounded-xl border border-amber-500/30 bg-slate-950/60 px-4 py-2.5 text-sm text-white"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Date Found *
                  </label>
                  <input
                    type="date"
                    value={form.dateFound}
                    onChange={(e) => setForm({ ...form, dateFound: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Approximate Time Found
                  </label>
                  <input
                    type="text"
                    value={form.timeFound}
                    onChange={(e) => setForm({ ...form, timeFound: e.target.value })}
                    placeholder="e.g., 5:45 PM"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Campus Location Found *
                  </label>
                  <select
                    value={form.campusLocationId}
                    onChange={(e) =>
                      setForm({ ...form, campusLocationId: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-4 py-2.5 text-sm"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <CampusMapSelector
                locations={locations}
                selectedId={form.campusLocationId}
                onSelect={(id) => setForm({ ...form, campusLocationId: id })}
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Exact Spot (Private—used by Verification Agent only)
                </label>
                <input
                  type="text"
                  value={form.locationDetails}
                  onChange={(e) =>
                    setForm({ ...form, locationDetails: e.target.value })
                  }
                  placeholder="e.g., Floor 3 silent pod 3B"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <ImageUploader
              images={images}
              onChange={setImages}
              contextHints={{
                title: form.title,
                category: form.category,
                color: form.color,
                brand: form.brand,
              }}
            />
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Current Item Custody Location *
                </label>
                <input
                  type="text"
                  value={form.custodyLocation}
                  onChange={(e) =>
                    setForm({ ...form, custodyLocation: e.target.value })
                  }
                  placeholder="e.g., Turned in to Central Science Library Front Desk"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Safe Handover Preferences *
                </label>
                <input
                  type="text"
                  value={form.handoverPreference}
                  onChange={(e) =>
                    setForm({ ...form, handoverPreference: e.target.value })
                  }
                  placeholder="e.g., Meet at Main Campus Security Desk between 10am-5pm"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.canDeliverToSecurity}
                  onChange={(e) =>
                    setForm({ ...form, canDeliverToSecurity: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-emerald-500"
                />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> I can deliver this item to
                    Campus Security or an authorized Safe Hub desk
                  </p>
                  <p className="text-slate-300">
                    Recommended for laptops, wallets, ID cards, and high-value items.
                  </p>
                </div>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10">
            <SecondaryButton
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </SecondaryButton>

            {step < STEPS.length - 1 ? (
              <GradientButton
                type="button"
                onClick={() => {
                  if (validateStep()) setStep((s) => s + 1);
                }}
              >
                Continue <ArrowRight className="h-4 w-4" />
              </GradientButton>
            ) : (
              <GradientButton
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? "Logging Found Item..." : "Submit Found Report"}
                <Sparkles className="h-4 w-4" />
              </GradientButton>
            )}
          </div>
        </GlassCard>
      </div>
    </AppShell>
  );
}
