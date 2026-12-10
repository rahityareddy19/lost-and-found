"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, MessageSquare, ShieldCheck } from "lucide-react";
import { ButtonLink, GlassCard, GradientButton, SecondaryButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import type { ClaimResponse, ReportDetailItemDto } from "@/types/api";
import { FlagReportForm } from "./flag-report-form";

type ClaimAction = "CLAIM" | "CONTACT";

const LOGIN_PATH = "/auth/login";

const PROGRESS_TEXT: Record<ClaimAction, string> = {
  CLAIM: "Starting ownership verification…",
  CONTACT: "Opening a privacy-safe conversation…",
};

const REDIRECT_TEXT: Record<ClaimAction, string> = {
  CLAIM: "Claim started. Opening verification…",
  CONTACT: "Conversation ready. Opening messages…",
};

function claimDestination(result: ClaimResponse): string | null {
  if (result.redirectTo) return result.redirectTo;
  if (result.conversationId) return `/messages?c=${encodeURIComponent(result.conversationId)}`;
  return null;
}

/**
 * "Take Action" card: claim / privacy-safe contact for other users, a Match
 * Center shortcut for the owner, and the flag-for-review form. Progress and
 * results are announced through a persistent status region.
 */
export function ItemActionsCard({ item }: { item: ReportDetailItemDto }): React.ReactElement {
  const router = useRouter();
  const { user, toast } = useApp();
  const flagRegionId = useId();
  const [busy, setBusy] = useState(false);
  const [flagOpen, setFlagOpen] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleClaimOrContact(action: ClaimAction): Promise<void> {
    if (!user) {
      toast({
        type: "info",
        title: "Sign in required",
        description: "Please sign in or choose a Demo Account first.",
      });
      router.push(LOGIN_PATH);
      return;
    }
    setBusy(true);
    setActionError(null);
    setStatusText(PROGRESS_TEXT[action]);
    try {
      const result = await apiFetch<ClaimResponse>(`/api/reports/${item.id}/claim`, {
        method: "POST",
        json: { action },
      });
      const destination = claimDestination(result);
      setStatusText(destination ? REDIRECT_TEXT[action] : "Request sent.");
      if (destination) router.push(destination);
    } catch (err) {
      setStatusText("");
      setActionError(getErrorMessage(err, "That action could not be completed."));
    } finally {
      setBusy(false);
    }
  }

  function handleFlagSubmitted(message: string): void {
    setFlagOpen(false);
    setStatusText(message);
  }

  return (
    <GlassCard className="p-6 space-y-4 border-violet-500/30">
      <h2 className="text-lg font-bold">Take Action</h2>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        All claims require private ownership verification before personal handover is arranged.
      </p>

      <div className="space-y-2.5">
        {item.isOwner ? (
          <ButtonLink href="/matches" variant="primary" className="w-full">
            Check AI Matches for This Report
          </ButtonLink>
        ) : (
          <>
            <GradientButton
              type="button"
              disabled={busy}
              onClick={() => void handleClaimOrContact("CLAIM")}
              className="w-full"
            >
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              {item.type === "FOUND" ? "This might be mine" : "I found this item"}
            </GradientButton>
            <SecondaryButton
              type="button"
              disabled={busy}
              onClick={() => void handleClaimOrContact("CONTACT")}
              className="w-full"
            >
              <MessageSquare
                aria-hidden="true"
                className="h-4 w-4 text-cyan-600 dark:text-cyan-400"
              />
              Contact safely (Privacy-Protected)
            </SecondaryButton>
          </>
        )}

        <SecondaryButton
          type="button"
          onClick={() => setFlagOpen((open) => !open)}
          aria-expanded={flagOpen}
          aria-controls={flagRegionId}
          className="w-full text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/10"
        >
          <Flag aria-hidden="true" className="h-4 w-4" />
          Report inaccurate information
        </SecondaryButton>
      </div>

      {actionError && (
        <p role="alert" className="text-xs font-semibold text-rose-800 dark:text-rose-300">
          {actionError}
        </p>
      )}

      <div id={flagRegionId} hidden={!flagOpen}>
        {flagOpen && (
          <FlagReportForm
            item={item}
            onSubmitted={handleFlagSubmitted}
            onCancel={() => setFlagOpen(false)}
          />
        )}
      </div>

      <p role="status" className="text-xs text-emerald-800 dark:text-emerald-300">
        {statusText}
      </p>
    </GlassCard>
  );
}
