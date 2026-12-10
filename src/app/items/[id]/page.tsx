"use client";

import React, { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Calendar,
  Flag,
  Lock,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Tag,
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

interface DetailResponse {
  item: {
    id: string;
    type: "LOST" | "FOUND";
    reportCode: string;
    title: string;
    category: string;
    description: string;
    brand: string | null;
    model: string | null;
    color: string | null;
    publicAreaLabel: string;
    status: string;
    aiSummary: string | null;
    aiKeywords: string[];
    distinctiveMarks: string | null;
    visibleDetails: string | null;
    date: string;
    time: string | null;
    custodyLocation: string | null;
    handoverPreference: string | null;
    canDeliverToSecurity: boolean | null;
    rewardInfo: string | null;
    reporterDisplayName: string;
    isOwner: boolean;
    images: Array<{
      id: string;
      url: string;
      fileName: string;
      aiTags: string[];
      aiSummary: string | null;
    }>;
  };
  matches: Array<{
    id: string;
    overallScore: number;
    confidenceLabel: string;
    status: string;
    reasons: string[];
    explanationSummary: string;
    counterpart: {
      id: string;
      title: string;
      publicAreaLabel: string;
      images: Array<{ url: string }>;
    };
  }>;
  related: Array<{
    id: string;
    type: "LOST" | "FOUND";
    title: string;
    publicAreaLabel: string;
    images: Array<{ url: string }>;
  }>;
  timeline: Array<{
    id: string;
    agentName: string | null;
    summary: string;
    createdAt: string;
  }>;
}

function ItemDetailInner({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, toast } = useApp();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState("Inaccurate item details");
  const [flagDetails, setFlagDetails] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${id}`, { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleClaimOrContact(action: "CLAIM" | "CONTACT") {
    if (!user) {
      toast({
        type: "info",
        title: "Sign in required",
        description: "Please sign in or choose a Demo Account first.",
      });
      router.push("/auth/login");
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/reports/${id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const resData = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: resData.error || "Action failed" });
        return;
      }
      if (resData.redirectTo) {
        router.push(resData.redirectTo);
      } else if (resData.conversationId) {
        router.push(`/messages?c=${resData.conversationId}`);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function submitFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push("/auth/login");
      return;
    }
    if (!data) return;
    const res = await fetch("/api/flags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportType: data.item.type,
        reportId: data.item.id,
        reason: flagReason,
        details: flagDetails,
      }),
    });
    if (res.ok) {
      toast({
        type: "success",
        title: "Report flagged for staff review",
        description: "Trust & Safety Agent logged your feedback.",
      });
      setFlagOpen(false);
      setFlagDetails("");
    } else {
      const d = await res.json();
      toast({ type: "error", title: d.error || "Could not submit flag" });
    }
  }

  if (loading) {
    return (
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <SkeletonCard />
        </div>
        <div className="lg:col-span-5">
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={<Sparkles className="h-7 w-7" />}
        title="Report not found"
        description="This item report may have been archived or removed."
        action={
          <Link href="/browse">
            <SecondaryButton>Back to Marketplace</SecondaryButton>
          </Link>
        }
      />
    );
  }

  const { item, matches, related, timeline } = data;
  const gallery =
    item.images.length > 0
      ? item.images
      : [{ id: "fallback", url: "/demo-items/backpack.svg", fileName: "Placeholder", aiTags: [], aiSummary: null }];

  return (
      <div className="space-y-6">
        <Link
          href="/browse"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Browse Marketplace
        </Link>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Gallery + Details + Timeline */}
          <div className="lg:col-span-7 space-y-6">
            <GlassCard className="p-4 sm:p-6 space-y-4">
              <div className="relative h-72 sm:h-80 rounded-2xl overflow-hidden bg-slate-900 border border-white/10">
                <img
                  src={gallery[activeImage]?.url}
                  alt={item.title}
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-3 left-3 flex gap-2">
                  <StatusBadge status={item.type} />
                  <StatusBadge status={item.status} />
                </div>
              </div>

              {gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {gallery.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      className={`h-16 w-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                        idx === activeImage
                          ? "border-pink-400"
                          : "border-white/10 opacity-70"
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.fileName}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {gallery[activeImage]?.aiSummary && (
                <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3.5 py-2.5 text-xs text-cyan-300 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{gallery[activeImage].aiSummary}</span>
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-violet-400">
                  {item.reportCode}
                </span>
                <span className="text-xs text-slate-400">
                  Posted by {item.reporterDisplayName}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold">{item.title}</h1>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {item.description}
              </p>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                  <span className="text-slate-400 block">Category &amp; Brand</span>
                  <span className="font-semibold">
                    {item.category} {item.brand ? `· ${item.brand}` : ""}{" "}
                    {item.model ? `(${item.model})` : ""}
                  </span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                  <span className="text-slate-400 block">Primary Color</span>
                  <span className="font-semibold">
                    {item.color || "Not specified"}
                  </span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-pink-400" /> Privacy-Safe
                    Campus Zone
                  </span>
                  <span className="font-semibold">{item.publicAreaLabel}</span>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-violet-400" />{" "}
                    {item.type === "LOST" ? "Date Lost" : "Date Found"}
                  </span>
                  <span className="font-semibold">
                    {formatDateTime(item.date)} {item.time ? `· ${item.time}` : ""}
                  </span>
                </div>
              </div>

              {(item.distinctiveMarks || item.visibleDetails) && (
                <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-3.5 text-xs space-y-1">
                  <span className="font-semibold text-violet-300 flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" /> Public Identifying Cues
                  </span>
                  <p className="text-slate-200">
                    {item.distinctiveMarks || item.visibleDetails}
                  </p>
                </div>
              )}

              {item.type === "FOUND" && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> Custody &amp; Handover Info
                  </p>
                  <p className="text-slate-200">
                    <strong>Current Custody:</strong> {item.custodyLocation}
                  </p>
                  <p className="text-slate-300">
                    <strong>Handover Preference:</strong> {item.handoverPreference}
                  </p>
                  <p className="text-slate-400 flex items-center gap-1 pt-1">
                    <Lock className="h-3.5 w-3.5" /> Private ownership verification
                    details are sealed and never exposed publicly.
                  </p>
                </div>
              )}
            </GlassCard>

            {/* Report Activity Timeline */}
            <GlassCard className="p-6 space-y-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Bot className="h-5 w-5 text-violet-400" />
                Report &amp; Agent Activity Timeline
              </h2>
              {timeline.length > 0 ? (
                <div className="space-y-3">
                  {timeline.map((t) => (
                    <div
                      key={t.id}
                      className="pl-4 border-l-2 border-violet-500/40 relative space-y-0.5"
                    >
                      <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-cyan-400" />
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-cyan-400">
                          {(t.agentName || "SYSTEM").replace(/_/g, " ")}
                        </span>
                        <span className="text-slate-400">
                          {formatRelativeTime(t.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{t.summary}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Intake Agent logged this submission. Matching scans run
                  automatically.
                </p>
              )}
            </GlassCard>
          </div>

          {/* Right 5 Cols: Actions + AI Match Explanation + Related */}
          <div className="lg:col-span-5 space-y-6">
            <GlassCard className="p-6 space-y-4 border-violet-500/30">
              <h2 className="text-lg font-bold">Take Action</h2>
              <p className="text-xs text-slate-400">
                All claims require private ownership verification before personal
                handover is arranged.
              </p>

              <div className="space-y-2.5">
                {!item.isOwner && (
                  <>
                    <GradientButton
                      disabled={busyAction}
                      onClick={() => handleClaimOrContact("CLAIM")}
                      className="w-full"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {item.type === "FOUND"
                        ? "This might be mine"
                        : "I found this item"}
                    </GradientButton>

                    <SecondaryButton
                      disabled={busyAction}
                      onClick={() => handleClaimOrContact("CONTACT")}
                      className="w-full"
                    >
                      <MessageSquare className="h-4 w-4 text-cyan-400" />
                      Contact safely (Privacy-Protected)
                    </SecondaryButton>
                  </>
                )}

                {item.isOwner && (
                  <Link href="/matches" className="block">
                    <GradientButton className="w-full">
                      Check AI Matches for This Report
                    </GradientButton>
                  </Link>
                )}

                <SecondaryButton
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="w-full text-rose-400 border-rose-500/30 hover:bg-rose-500/10"
                >
                  <Flag className="h-4 w-4" />
                  Report inaccurate information
                </SecondaryButton>
              </div>

              {flagOpen && (
                <form
                  onSubmit={submitFlag}
                  className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-rose-300">
                    Flag Report for Campus Staff Review
                  </p>
                  <select
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/70 border border-white/15 px-3 py-2 text-xs"
                  >
                    <option>Inaccurate item details</option>
                    <option>Duplicate submission</option>
                    <option>Exposed sensitive private info</option>
                    <option>Suspicious or spam activity</option>
                  </select>
                  <textarea
                    rows={2}
                    value={flagDetails}
                    onChange={(e) => setFlagDetails(e.target.value)}
                    placeholder="Additional context for staff..."
                    className="w-full rounded-xl bg-slate-950/70 border border-white/15 px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <SecondaryButton
                      type="button"
                      onClick={() => setFlagOpen(false)}
                      className="text-xs py-1.5 px-3"
                    >
                      Cancel
                    </SecondaryButton>
                    <button
                      type="submit"
                      className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Submit Flag
                    </button>
                  </div>
                </form>
              )}
            </GlassCard>

            {/* AI Match Explanation */}
            <GlassCard className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-pink-400" />
                  AI-Assisted Match Candidates
                </h2>
                <Link href="/matches" className="text-xs text-violet-400 hover:underline">
                  Match Center
                </Link>
              </div>

              {matches.length > 0 ? (
                <div className="space-y-3">
                  {matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded-full gradient-brand px-2.5 py-0.5 text-xs font-bold text-white">
                          {m.overallScore}% AI-Assisted
                        </span>
                        <StatusBadge status={m.confidenceLabel} />
                      </div>
                      <p className="text-sm font-semibold">
                        {m.counterpart.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {m.explanationSummary}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.reasons.map((r) => (
                          <span
                            key={r}
                            className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] text-violet-300"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <Link href={`/verify/${m.id}`} className="block pt-1">
                        <SecondaryButton className="w-full text-xs py-2">
                          Start Ownership Verification
                        </SecondaryButton>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No automated matches linked yet. AI Matching scans continuously.
                </p>
              )}
            </GlassCard>

            {/* Related Reports */}
            {related.length > 0 && (
              <GlassCard className="p-6 space-y-3">
                <h2 className="text-base font-bold">Related Category Reports</h2>
                <div className="space-y-2.5">
                  {related.map((r) => (
                    <Link
                      key={r.id}
                      href={`/items/${r.id}`}
                      className="flex items-center gap-3 rounded-xl border border-white/10 p-2.5 hover:border-violet-400/40 transition"
                    >
                      <img
                        src={r.images[0]?.url || "/demo-items/backpack.svg"}
                        alt={r.title}
                        className="h-12 w-12 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <StatusBadge status={r.type} />
                        <p className="text-xs font-semibold truncate mt-0.5">
                          {r.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {r.publicAreaLabel}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      </div>
  );
}

export default function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <AppShell>
      <Suspense fallback={<SkeletonCard />}>
        <ItemDetailInner params={params} />
      </Suspense>
    </AppShell>
  );
}
