"use client";

import React, { useEffect, useId, useRef } from "react";
import { Bot, CheckCircle2, Sparkles } from "lucide-react";
import {
  ButtonLink,
  GlassCard,
  StatusBadge,
  VisuallyHidden,
  type ButtonVariant,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ReportKind, SubmittedMatchView, SubmittedReportView } from "./report-types";

interface ResultLink {
  href: string;
  label: string;
  variant: ButtonVariant;
}

interface ResultContent {
  heading: string;
  statusTitle: string;
  statusNote: string;
  matchesHeading: string;
  noMatches: string;
  matchLink: (match: SubmittedMatchView) => ResultLink;
  actions: (view: SubmittedReportView) => ResultLink[];
  tone: { card: string; icon: string; code: string; note: string };
}

const RESULT_CONTENT: Record<ReportKind, ResultContent> = {
  lost: {
    heading: "Lost Report Published",
    statusTitle: "Intake & Matching Agent Status",
    statusNote:
      "Matching will continue automatically as new found items are reported on campus. You will receive instant alerts on any new fits.",
    matchesHeading: "Initial AI-Assisted Matches",
    noMatches:
      "No immediate found-item matches scored above threshold yet. The Matching Agent is monitoring incoming reports continuously.",
    matchLink: (match) => ({
      href: `/verify/${match.id}`,
      label: "Answer Verification",
      variant: "primary",
    }),
    actions: ({ report }) => [
      { href: `/items/${report.id}`, label: "View Report Page", variant: "primary" },
      { href: "/matches", label: "Open AI Match Center", variant: "secondary" },
      { href: "/dashboard", label: "Return to Dashboard", variant: "secondary" },
    ],
    tone: {
      card: "border-emerald-500/30",
      icon: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400",
      code: "text-emerald-700 dark:text-emerald-400",
      note: "text-cyan-800 dark:text-cyan-300",
    },
  },
  found: {
    heading: "Found Item Logged Safely",
    statusTitle: "AI Verification & Matching Active",
    statusNote:
      "Your private ownership verification details are sealed—only the Verification Agent uses them to challenge potential claimants.",
    matchesHeading: "Possible Lost Reports Identified",
    noMatches:
      "No existing lost reports matched above threshold yet. The potential owner will be alerted automatically if they submit a report.",
    matchLink: () => ({ href: "/matches", label: "View Match", variant: "secondary" }),
    actions: ({ report }) => [
      { href: `/items/${report.id}`, label: "View Public Listing", variant: "primary" },
      { href: "/dashboard", label: "Go to Dashboard", variant: "secondary" },
    ],
    tone: {
      card: "border-cyan-500/30",
      icon: "bg-cyan-500/20 text-cyan-700 dark:text-cyan-400",
      code: "text-cyan-700 dark:text-cyan-400",
      note: "text-emerald-800 dark:text-emerald-300",
    },
  },
};

function MatchRow({
  match,
  link,
}: {
  match: SubmittedMatchView;
  link: ResultLink;
}): React.ReactElement {
  return (
    <li className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white/40 p-4 sm:flex-row sm:items-center dark:border-white/15 dark:bg-white/[0.04]">
      <div>
        <div className="flex items-center gap-2">
          <span className="gradient-brand rounded-full px-2.5 py-0.5 text-xs font-bold text-white">
            {match.overallScore}% AI-Assisted
          </span>
          <StatusBadge status={match.confidenceLabel} />
        </div>
        <p className="mt-1 text-sm font-semibold">{match.counterpart.title}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {match.counterpart.publicAreaLabel}
        </p>
      </div>
      <ButtonLink href={link.href} variant={link.variant} className="text-xs">
        {link.label}
        <VisuallyHidden>: {match.counterpart.title}</VisuallyHidden>
      </ButtonLink>
    </li>
  );
}

export interface SubmittedResultProps {
  kind: ReportKind;
  view: SubmittedReportView;
}

/**
 * Confirmation screen shown after a report is accepted: report code, agent
 * status and the first AI-assisted matches. Focus moves to its heading on
 * mount so keyboard and screen-reader users land on the new content.
 */
export function SubmittedResult({ kind, view }: SubmittedResultProps): React.ReactElement {
  const headingId = useId();
  const matchesHeadingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const content = RESULT_CONTENT[kind];

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <GlassCard
        as="section"
        aria-labelledby={headingId}
        className={cn("space-y-5 p-6 sm:p-8", content.tone.card)}
      >
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-2xl",
              content.tone.icon
            )}
          >
            <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
          </div>
          <div>
            <p className={cn("font-mono text-xs", content.tone.code)}>
              Report ID: {view.report.reportCode}
            </p>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="text-2xl font-bold">
              {content.heading}
            </h1>
          </div>
        </div>

        <div className="space-y-1.5 rounded-2xl border border-violet-500/25 bg-violet-500/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-violet-800 dark:text-violet-300">
            <Bot aria-hidden="true" className="h-4 w-4" /> {content.statusTitle}
          </p>
          {view.report.aiSummary && (
            <p className="text-xs text-slate-700 dark:text-slate-300">{view.report.aiSummary}</p>
          )}
          <p className={cn("text-xs", content.tone.note)}>{content.statusNote}</p>
        </div>

        <section aria-labelledby={matchesHeadingId} className="space-y-3">
          <h2 id={matchesHeadingId} className="flex items-center gap-2 text-base font-bold">
            <Sparkles aria-hidden="true" className="h-4 w-4 text-pink-600 dark:text-pink-400" />
            {content.matchesHeading} ({view.matches.length})
          </h2>
          {view.matches.length > 0 ? (
            <ul className="space-y-2.5">
              {view.matches.map((match) => (
                <MatchRow key={match.id} match={match} link={content.matchLink(match)} />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400">{content.noMatches}</p>
          )}
        </section>

        <div className="flex flex-wrap gap-3 pt-2">
          {content.actions(view).map((action) => (
            <ButtonLink key={action.href} href={action.href} variant={action.variant}>
              {action.label}
            </ButtonLink>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
