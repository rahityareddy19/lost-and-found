"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  FilePlus2,
  Lock,
  MapPin,
  Quote,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GlassCard, GradientButton, SecondaryButton } from "@/components/ui";

interface LandingStats {
  itemsReunited: number;
  activeReports: number;
  avgMatchTime: string;
  matchAccuracy: number;
}

export default function LandingPage() {
  const [stats, setStats] = useState<LandingStats>({
    itemsReunited: 145,
    activeReports: 12,
    avgMatchTime: "14 mins",
    matchAccuracy: 92,
  });

  useEffect(() => {
    fetch("/api/meta")
      .then((r) => r.json())
      .then((d) => {
        if (d.stats) setStats(d.stats);
      })
      .catch(() => {});
  }, []);

  return (
    <AppShell showSidebar={false}>
      <div className="space-y-16 py-4 sm:py-8">
        {/* Hero Section */}
        <section className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-600 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5 text-pink-400" />
              <span>AI-Assisted Campus Lost &amp; Found Intelligence</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
              Find what matters.{" "}
              <span className="gradient-brand-text block sm:inline">
                Return what belongs.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              <strong>Lost &amp; Found Detective</strong> connects lost-item reports
              with found-item submissions using AI-assisted image analysis,
              descriptions, timestamps, and campus proximity—then verifies true
              ownership privately before guiding safe handovers.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link href="/report/lost">
                <GradientButton className="px-6 py-3 text-base">
                  <FilePlus2 className="h-5 w-5" />
                  Report Lost Item
                </GradientButton>
              </Link>
              <Link href="/report/found">
                <SecondaryButton className="px-6 py-3 text-base border-cyan-500/40 hover:border-cyan-400">
                  <SearchCheck className="h-5 w-5 text-cyan-400" />
                  Report Found Item
                </SecondaryButton>
              </Link>
              <Link
                href="/browse"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:underline px-2 py-2"
              >
                <Compass className="h-4 w-4" />
                Browse Marketplace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Private
                ownership questions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-cyan-400" /> Zero exposed contact info
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-4 w-4 text-pink-400" /> 7-agent recovery workflow
              </span>
            </div>
          </div>

          {/* Animated AI Connection Visual */}
          <div className="lg:col-span-5">
            <div className="relative glass-card rounded-3xl p-6 overflow-hidden border border-violet-500/25 shadow-2xl">
              <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-pink-500/20 blur-2xl" />
              <div className="absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-cyan-500/20 blur-2xl" />

              <div className="relative space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-violet-400 uppercase tracking-wider">
                    Live AI Match Pipeline
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-2.5 py-0.5">
                    93% AI-Assisted Fit
                  </span>
                </div>

                {/* Lost Item Card */}
                <div className="animate-float-slow rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 flex items-center gap-3">
                  <img
                    src="/demo-items/macbook.svg"
                    alt="Lost MacBook illustration"
                    className="h-14 w-16 rounded-xl object-cover shrink-0 border border-white/10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase text-rose-400">
                        Lost Report
                      </span>
                      <span className="text-[10px] text-slate-400">Library Fl 3</span>
                    </div>
                    <p className="text-sm font-semibold truncate">
                      Space Gray MacBook Pro 14&quot;
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      &ldquo;Orange fox sticker on corner&rdquo;
                    </p>
                  </div>
                </div>

                {/* Animated Connector */}
                <div className="flex items-center justify-center gap-3 py-1">
                  <div className="h-8 flex-1 border-t-2 border-dashed border-violet-500/40 relative top-4" />
                  <div className="relative">
                    <span className="absolute inset-0 rounded-full gradient-brand animate-pulse-ring" />
                    <div className="relative h-11 w-11 rounded-full gradient-brand flex items-center justify-center text-white shadow-lg">
                      <Zap className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="h-8 flex-1 border-t-2 border-dashed border-cyan-500/40 relative top-4" />
                </div>

                <div className="flex flex-wrap justify-center gap-1.5 text-[11px]">
                  {[
                    "Image 30%",
                    "Category 15%",
                    "Location 10%",
                    "Time 10%",
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-slate-200"
                    >
                      {chip}
                    </span>
                  ))}
                </div>

                {/* Found Item Card */}
                <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 flex items-center gap-3">
                  <img
                    src="/demo-items/macbook.svg"
                    alt="Found MacBook illustration"
                    className="h-14 w-16 rounded-xl object-cover shrink-0 border border-white/10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase text-cyan-400">
                        Found Submission
                      </span>
                      <span className="text-[10px] text-slate-400">4 hrs later</span>
                    </div>
                    <p className="text-sm font-semibold truncate">
                      Apple MacBook Pro (Safe Custody)
                    </p>
                    <p className="text-xs text-emerald-400 flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ownership verified via
                      private prompt
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Campus Statistics */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Items Reunited",
              value: `${stats.itemsReunited}+`,
              sub: "Verified campus returns",
              color: "text-emerald-400",
            },
            {
              label: "Active Reports",
              value: String(stats.activeReports),
              sub: "Currently monitored by AI",
              color: "text-cyan-400",
            },
            {
              label: "Average Match Time",
              value: stats.avgMatchTime,
              sub: "Automated cross-check",
              color: "text-violet-400",
            },
            {
              label: "Match Precision",
              value: `${stats.matchAccuracy}%`,
              sub: "AI-assisted relevance",
              color: "text-amber-400",
            },
          ].map((stat) => (
            <GlassCard key={stat.label} className="text-center space-y-1">
              <p className={`text-3xl sm:text-4xl font-extrabold ${stat.color}`}>
                {stat.value}
              </p>
              <p className="text-sm font-semibold">{stat.label}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stat.sub}
              </p>
            </GlassCard>
          ))}
        </section>

        {/* 4 Core Feature Cards */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold">
              Built for Trust, Speed, and Campus Safety
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Seven specialized AI agents coordinate intake, visual analysis,
              weighted matching, private verification, and safe handover.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Camera,
                title: "Image Intelligence",
                accent: "from-violet-500 to-indigo-500",
                desc: "Scans uploaded photos to extract category, colors, brand cues, and visual tags automatically.",
              },
              {
                icon: Sparkles,
                title: "Smart Matching",
                accent: "from-pink-500 to-rose-500",
                desc: "Explainable 7-factor weighted scoring across image, color, text, timestamp, and campus distance.",
              },
              {
                icon: ShieldCheck,
                title: "Ownership Verification",
                accent: "from-cyan-500 to-blue-500",
                desc: "Asks private report questions without exposing answers—escalating uncertain cases to staff.",
              },
              {
                icon: MapPin,
                title: "Safe Recovery Coordination",
                accent: "from-amber-500 to-orange-500",
                desc: "Privacy-safe messaging and guided handovers at staffed Campus Safe Hubs with dual confirmation.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <GlassCard key={f.title} hover className="space-y-3">
                  <div
                    className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${f.accent} flex items-center justify-center text-white shadow-lg`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold">{f.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {f.desc}
                  </p>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Campus Impact & Testimonials */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Campus Impact Stories
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Real workflows powering Northbridge University &amp; campus security desks.
              </p>
            </div>
            <Link href="/auth/login">
              <SecondaryButton>
                Try Interactive Demo Accounts <ArrowRight className="h-4 w-4" />
              </SecondaryButton>
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                quote:
                  "I left my MacBook on the 3rd floor of the Science Library before an exam. Within 20 minutes the Matching Agent paired my report and verified my fox sticker privately.",
                author: "Maya Lin",
                role: "Computer Science Junior",
              },
              {
                quote:
                  "When I found a laptop and a wallet on campus, I didn't have to share my phone number with strangers. Verification questions and Safe Hub pickup made returning them effortless.",
                author: "Alex Rivera",
                role: "Student Volunteer Finder",
              },
              {
                quote:
                  "Our security desk cut manual claim disputes in half. Staff can review borderline verifications, inspect audit trails, and export reports in one click.",
                author: "Officer Elena Vance",
                role: "Campus Safety Coordinator",
              },
            ].map((t) => (
              <GlassCard key={t.author} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <Quote className="h-5 w-5 text-pink-400" />
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <div className="border-t border-slate-200 dark:border-white/10 pt-3">
                  <p className="text-sm font-bold">{t.author}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.role}</p>
                </div>
              </GlassCard>
            ))}
          </div>
        </section>

        {/* Quick CTA Banner */}
        <section className="glass-card rounded-3xl p-8 sm:p-10 border border-violet-500/30 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Clock className="h-4 w-4" /> Ready in seconds with preloaded demo data
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Experience the full recovery journey now
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
              Jump in as a student who lost a laptop, a finder, or campus staff—no
              setup required.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link href="/auth/login">
              <GradientButton className="px-6 py-3">
                Launch Demo Mode
              </GradientButton>
            </Link>
            <Link href="/matches">
              <SecondaryButton className="px-6 py-3">
                Explore AI Match Center
              </SecondaryButton>
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
