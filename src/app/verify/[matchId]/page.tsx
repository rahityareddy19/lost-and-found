"use client";

import React, { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  ShieldCheck,
  ShieldQuestion,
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

interface VerifyResponse {
  match: {
    id: string;
    overallScore: number;
    confidenceLabel: string;
    status: string;
    reasons: string[];
    lostReport: { id: string; title: string; publicAreaLabel: string };
    foundReport: {
      id: string;
      title: string;
      publicAreaLabel: string;
      custodyLocation: string | null;
    };
    recoveryCase: { id: string; caseCode: string; stage: string } | null;
  };
  questions: Array<{
    id: string;
    questionText: string;
    hint: string | null;
    orderIndex: number;
  }>;
  attempts: Array<{
    id: string;
    score: number;
    outcome: string;
    aiEvaluation: string;
    reviewNotes: string | null;
    createdAt: string;
  }>;
}

function VerifyMatchInner({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = use(params);
  const router = useRouter();
  const { user, authLoading, toast } = useApp();
  const [data, setData] = useState<VerifyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/verify/${matchId}`, { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    if (!authLoading && user) {
      load();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        answers: data.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] || "",
        })),
      };
      const res = await fetch(`/api/verify/${matchId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error || "Verification submission failed");
        return;
      }
      toast({
        type:
          result.attempt.outcome === "VERIFIED"
            ? "success"
            : result.attempt.outcome === "NEEDS_MANUAL_REVIEW"
            ? "warning"
            : "error",
        title: `Verification: ${result.attempt.outcome.replace(/_/g, " ")}`,
        description: `Score: ${result.attempt.score}%`,
      });
      await load();
    } catch {
      setError("Network error submitting verification answers.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <SkeletonCard />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon={<Lock className="h-7 w-7" />}
          title="Sign in to verify ownership"
          description="Ownership verification is protected per account and rate-limited against guessing."
          action={
            <Link href="/auth/login">
              <GradientButton>Sign In / Demo Login</GradientButton>
            </Link>
          }
        />
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={<ShieldQuestion className="h-7 w-7" />}
        title="Match record not found"
        description="This match may have been removed or is unavailable."
        action={
          <Link href="/matches">
            <SecondaryButton>Back to Match Center</SecondaryButton>
          </Link>
        }
      />
    );
  }

  const latest = data.attempts[0];
  const isVerified =
    data.match.status === "VERIFIED" || latest?.outcome === "VERIFIED";

  return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/matches"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to AI Match Center
        </Link>

        <GlassCard className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                <ShieldCheck className="h-4 w-4" /> Verification Agent Challenge
              </span>
              <h1 className="text-2xl font-bold mt-0.5">
                Confirm True Ownership
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Matching: <strong>{data.match.foundReport.title}</strong> (
                {data.match.foundReport.publicAreaLabel})
              </p>
            </div>
            <StatusBadge status={data.match.status} />
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              Expected answers from the finder&apos;s private report are never
              displayed. Attempts are rate-limited and recorded in the security
              audit log.
            </span>
          </div>

          {isVerified ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                Ownership Verified ({latest?.score ?? 90}% alignment)
              </div>
              <p className="text-xs text-slate-300">
                {latest?.aiEvaluation ||
                  "Verification Agent confirmed sufficient private detail alignment."}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <GradientButton
                  type="button"
                  onClick={() => router.push("/recovery")}
                >
                  Proceed to Recovery Coordination
                </GradientButton>
                <Link href="/messages">
                  <SecondaryButton>Open Safe Messaging</SecondaryButton>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              {data.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 space-y-2"
                >
                  <label className="text-sm font-semibold block">
                    {idx + 1}. {q.questionText}
                  </label>
                  {q.hint && (
                    <p className="text-[11px] text-slate-400">Hint: {q.hint}</p>
                  )}
                  <textarea
                    rows={2}
                    required
                    value={answers[q.id] || ""}
                    onChange={(e) =>
                      setAnswers({ ...answers, [q.id]: e.target.value })
                    }
                    placeholder="Enter specific private details..."
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2 text-sm"
                  />
                </div>
              ))}

              <GradientButton
                type="submit"
                disabled={submitting}
                className="w-full py-3"
              >
                {submitting
                  ? "Evaluating with Verification Agent..."
                  : "Submit Verification Answers"}
              </GradientButton>
            </form>
          )}

          {/* Attempt History */}
          {data.attempts.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
              <h2 className="text-sm font-bold">Verification Attempt Log</h2>
              <div className="space-y-2">
                {data.attempts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <StatusBadge status={a.outcome} />
                      <span className="font-bold text-cyan-300">
                        Score: {a.score}% · {formatRelativeTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-300">{a.aiEvaluation}</p>
                    {a.reviewNotes && (
                      <p className="text-amber-300">Staff Note: {a.reviewNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      </div>
  );
}

export default function VerifyMatchPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <AppShell>
      <Suspense fallback={<SkeletonCard />}>
        <VerifyMatchInner params={params} />
      </Suspense>
    </AppShell>
  );
}
