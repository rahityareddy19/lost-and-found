import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Compass,
  FilePlus2,
  Lock,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { MatchPipelineVisual } from "./match-pipeline-visual";

/** Landing hero: value proposition, primary report CTAs and the pipeline illustration. */
export function HeroSection(): React.ReactElement {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative grid lg:grid-cols-12 gap-8 items-center"
    >
      <div className="lg:col-span-7 space-y-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-pink-500 dark:text-pink-400" />
          AI-Assisted Campus Lost &amp; Found Intelligence
        </p>

        <h1
          id="hero-heading"
          className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]"
        >
          Find what matters.{" "}
          <span className="gradient-brand-text block sm:inline">Return what belongs.</span>
        </h1>

        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          <strong>Lost &amp; Found Detective</strong> connects lost-item reports with found-item
          submissions using AI-assisted image analysis, descriptions, timestamps, and campus
          proximity—then verifies true ownership privately before guiding safe handovers.
        </p>

        <div className="flex flex-wrap items-center gap-3.5 pt-1">
          <ButtonLink href="/report/lost" variant="primary" className="px-6 py-3 text-base">
            <FilePlus2 aria-hidden="true" className="h-5 w-5" />
            Report Lost Item
          </ButtonLink>
          <ButtonLink
            variant="secondary"
            href="/report/found"
            className="px-6 py-3 text-base border-cyan-500/40 hover:border-cyan-400"
          >
            <SearchCheck aria-hidden="true" className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            Report Found Item
          </ButtonLink>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 dark:text-violet-300 hover:underline px-2 py-2"
          >
            <Compass aria-hidden="true" className="h-4 w-4" />
            Browse Marketplace
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <ul className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-2">
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck
              aria-hidden="true"
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
            />
            Private ownership questions
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Lock aria-hidden="true" className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            Zero exposed contact info
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Bot aria-hidden="true" className="h-4 w-4 text-pink-600 dark:text-pink-400" />
            7-agent recovery workflow
          </li>
        </ul>
      </div>

      <div className="lg:col-span-5">
        <MatchPipelineVisual />
      </div>
    </section>
  );
}
