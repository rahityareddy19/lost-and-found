"use client";

import React from "react";
import { AppShell } from "@/components/app-shell";
import { CtaBanner } from "@/components/home/cta-banner";
import { FeaturesSection } from "@/components/home/features-section";
import { HeroSection } from "@/components/home/hero-section";
import { StatsSection } from "@/components/home/stats-section";
import { TestimonialsSection } from "@/components/home/testimonials-section";

/** Public landing page: value proposition, live stats, features and demo CTAs. */
export default function LandingPage(): React.ReactElement {
  return (
    <AppShell showSidebar={false}>
      <div className="space-y-16 py-4 sm:py-8">
        <HeroSection />
        <StatsSection />
        <FeaturesSection />
        <TestimonialsSection />
        <CtaBanner />
      </div>
    </AppShell>
  );
}
