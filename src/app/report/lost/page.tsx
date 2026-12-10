"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  FilePlus2,
  Lock,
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
  "Item Details",
  "Date & Location",
  "Image Upload",
  "Contact & Privacy",
];

export default function ReportLostPage() {
  const { user, refreshAuth, toast } = useApp();
  const [step, setStep] = useState(0);
  const [locations, setLocations] = useState<CampusLocNode[]>([]);
  const [images, setImages] = useState<UploadedImageMeta[]>([]);
  const [intakeTip, setIntakeTip] = useState<{
    summary: string;
    descriptionSuggestion: string | null;
    completenessScore: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedResult, setSubmittedResult] = useState<{
    report: { id: string; reportCode: string; title: string; aiSummary: string };
    matches: Array<{
      id: string;
      overallScore: number;
      confidenceLabel: string;
      foundReport: { id: string; title: string; publicAreaLabel: string };
    }>;
  } | null>(null);

  const [form, setForm] = useState({
    title: "",
    category: "Electronics",
    description: "",
    brand: "",
    model: "",
    color: "",
    distinctiveMarks: "",
    approxValue: "",
    privateNotes: "",
    dateLost: "",
    timeLost: "2:00 PM",
    campusLocationId: "",
    locationDetails: "",
    preferredContact: "IN_APP" as "IN_APP" | "EMAIL" | "PHONE",
    shareContactConsent: false,
    rewardInfo: "",
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      dateLost: prev.dateLost || new Date().toISOString().slice(0, 10),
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

  async function runLiveIntakeCheck() {
    if (!form.title && !form.description) return;
    try {
      const res = await fetch("/api/agents/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) setIntakeTip(await res.json());
    } catch {
      // ignore
    }
  }

  async function quickDemoSignIn() {
    const res = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona: "maya" }),
    });
    if (res.ok) {
      await refreshAuth();
      toast({ type: "success", title: "Signed in as Maya Lin (Demo)" });
    }
  }

  function validateCurrentStep(): boolean {
    setError("");
    if (step === 0) {
      if (form.title.trim().length < 3) {
        setError("Please enter an item title (at least 3 characters).");
        return false;
      }
      if (form.description.trim().length < 10) {
        setError("Please provide at least 10 characters in the description.");
        return false;
      }
      runLiveIntakeCheck();
    }
    if (step === 1) {
      if (!form.dateLost || !form.campusLocationId) {
        setError("Please select the date lost and campus location.");
        return false;
      }
    }
    return true;
  }

  async function handleSubmit() {
    if (!user) {
      setError("Please sign in (or click 1-click Demo Login) before submitting.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/reports/lost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, images }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit lost item report.");
        return;
      }
      setSubmittedResult(data);
      toast({
        type: "success",
        title: `Report ${data.report.reportCode} submitted!`,
        description: `Matching Agent found ${data.matches.length} potential match(es).`,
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
          <GlassCard className="p-6 sm:p-8 space-y-5 border-emerald-500/30">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-mono text-emerald-400">
                  Report ID: {submittedResult.report.reportCode}
                </p>
                <h1 className="text-2xl font-bold">Lost Report Published</h1>
              </div>
            </div>

            <div className="rounded-2xl bg-violet-500/10 border border-violet-500/25 p-4 space-y-1.5 text-sm">
              <p className="font-semibold text-violet-300 flex items-center gap-2">
                <Bot className="h-4 w-4" /> Intake &amp; Matching Agent Status
              </p>
              <p className="text-xs text-slate-300">{submittedResult.report.aiSummary}</p>
              <p className="text-xs text-cyan-300">
                Matching will continue automatically as new found items are reported on
                campus. You will receive instant alerts on any new fits.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-pink-400" />
                Initial AI-Assisted Matches ({submittedResult.matches.length})
              </h2>
              {submittedResult.matches.length > 0 ? (
                <div className="space-y-2.5">
                  {submittedResult.matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full gradient-brand px-2.5 py-0.5 text-xs font-bold text-white">
                            {m.overallScore}% AI-Assisted
                          </span>
                          <StatusBadge status={m.confidenceLabel} />
                        </div>
                        <p className="font-semibold text-sm mt-1">
                          {m.foundReport.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {m.foundReport.publicAreaLabel}
                        </p>
                      </div>
                      <Link href={`/verify/${m.id}`}>
                        <GradientButton className="text-xs">
                          Answer Verification
                        </GradientButton>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No immediate found-item matches scored above threshold yet. The
                  Matching Agent is monitoring incoming reports continuously.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href={`/items/${submittedResult.report.id}`}>
                <GradientButton>View Report Page</GradientButton>
              </Link>
              <Link href="/matches">
                <SecondaryButton>Open AI Match Center</SecondaryButton>
              </Link>
              <Link href="/dashboard">
                <SecondaryButton>Return to Dashboard</SecondaryButton>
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
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400">
              <FilePlus2 className="h-4 w-4" /> Step {step + 1} of {STEPS.length}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">
              Report a Lost Item
            </h1>
          </div>
          {!user && (
            <SecondaryButton onClick={quickDemoSignIn} className="text-xs">
              Quick Demo Sign-In (Maya)
            </SecondaryButton>
          )}
        </div>

        {/* Stepper */}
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
                    Item Title *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    onBlur={runLiveIntakeCheck}
                    placeholder='e.g., Space Gray MacBook Pro 14" or Blue Hydro Flask'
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
                    placeholder="e.g., Space Gray, Black, Teal"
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
                    placeholder="e.g., Apple, Sony, Fossil"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Model
                  </label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="e.g., WH-1000XM5, M3 Pro"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Detailed Description *
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    onBlur={runLiveIntakeCheck}
                    placeholder="Describe appearance, case, contents, and circumstances..."
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Distinctive Marks / Stickers
                  </label>
                  <input
                    type="text"
                    value={form.distinctiveMarks}
                    onChange={(e) =>
                      setForm({ ...form, distinctiveMarks: e.target.value })
                    }
                    placeholder="e.g., Fox sticker, engraved initials"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Approximate Value
                  </label>
                  <input
                    type="text"
                    value={form.approxValue}
                    onChange={(e) =>
                      setForm({ ...form, approxValue: e.target.value })
                    }
                    placeholder="e.g., $350"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              {intakeTip && (
                <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                      <Bot className="h-4 w-4" /> Intake Agent Preview
                    </span>
                    <span className="font-bold text-emerald-300">
                      {intakeTip.completenessScore}% Complete
                    </span>
                  </div>
                  <p className="text-slate-300">{intakeTip.summary}</p>
                  {intakeTip.descriptionSuggestion && (
                    <p className="text-amber-300">{intakeTip.descriptionSuggestion}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Date Lost *
                  </label>
                  <input
                    type="date"
                    value={form.dateLost}
                    onChange={(e) => setForm({ ...form, dateLost: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Approximate Time
                  </label>
                  <input
                    type="text"
                    value={form.timeLost}
                    onChange={(e) => setForm({ ...form, timeLost: e.target.value })}
                    placeholder="e.g., 4:30 PM"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold uppercase text-slate-400">
                    Campus Building / Zone *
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
                  Private Location Detail (Room / Floor — hidden publicly)
                </label>
                <input
                  type="text"
                  value={form.locationDetails}
                  onChange={(e) =>
                    setForm({ ...form, locationDetails: e.target.value })
                  }
                  placeholder="e.g., 3rd floor silent pod 3B near window outlets"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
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
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Preferred Contact Method
                </label>
                <select
                  value={form.preferredContact}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      preferredContact: e.target.value as "IN_APP" | "EMAIL" | "PHONE",
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-4 py-2.5 text-sm"
                >
                  <option value="IN_APP">Privacy-Safe In-App Messaging (Recommended)</option>
                  <option value="EMAIL">Campus Email (only after verification)</option>
                  <option value="PHONE">Phone (only after verification)</option>
                </select>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.shareContactConsent}
                  onChange={(e) =>
                    setForm({ ...form, shareContactConsent: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-violet-500"
                />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold">
                    Consent to share verified contact info after ownership approval
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Your email and phone are never shown publicly. Only verified
                    handover partners can view them if checked.
                  </p>
                </div>
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Private Ownership Notes (kept confidential)
                </label>
                <textarea
                  rows={2}
                  value={form.privateNotes}
                  onChange={(e) =>
                    setForm({ ...form, privateNotes: e.target.value })
                  }
                  placeholder="Wallpaper, serial suffix, or items inside..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Optional Reward / Thank-You Note
                </label>
                <input
                  type="text"
                  value={form.rewardInfo}
                  onChange={(e) =>
                    setForm({ ...form, rewardInfo: e.target.value })
                  }
                  placeholder="e.g., Coffee voucher & gratitude"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm"
                />
              </div>

              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 text-xs text-emerald-300 flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Exact room details and private notes remain hidden from public
                  search.
                </span>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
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
                  if (validateCurrentStep()) setStep((s) => s + 1);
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
                {submitting ? "Submitting & Matching..." : "Submit Lost Report"}
                <Sparkles className="h-4 w-4" />
              </GradientButton>
            )}
          </div>
        </GlassCard>
      </div>
    </AppShell>
  );
}
