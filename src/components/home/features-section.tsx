import React from "react";
import { GlassCard } from "@/components/ui";
import { cn } from "@/lib/utils";
import { FEATURES } from "./home-content";

/** The four core capabilities of the recovery platform. */
export function FeaturesSection(): React.ReactElement {
  return (
    <section aria-labelledby="features-heading" className="space-y-6">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h2 id="features-heading" className="text-2xl sm:text-3xl font-bold">
          Built for Trust, Speed, and Campus Safety
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Seven specialized AI agents coordinate intake, visual analysis, weighted matching, private
          verification, and safe handover.
        </p>
      </div>

      <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <li key={feature.title}>
              <GlassCard hover className="h-full space-y-3">
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-11 w-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white shadow-lg",
                    feature.accent
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold">{feature.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </GlassCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
