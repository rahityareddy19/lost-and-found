import React from "react";
import { Clock } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { CALL_TO_ACTION } from "./home-content";

/** Closing call to action pointing at sign-in (demo mode when enabled) and the Match Center. */
export function CtaBanner(): React.ReactElement {
  return (
    <section
      aria-labelledby="cta-heading"
      className="glass-card rounded-3xl p-8 sm:p-10 border border-violet-500/30 flex flex-col lg:flex-row items-center justify-between gap-6"
    >
      <div className="space-y-2 text-center lg:text-left">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Clock aria-hidden="true" className="h-4 w-4" /> {CALL_TO_ACTION.eyebrow}
        </p>
        <h2 id="cta-heading" className="text-2xl sm:text-3xl font-bold">
          {CALL_TO_ACTION.heading}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">{CALL_TO_ACTION.body}</p>
      </div>
      <div className="flex flex-wrap gap-3 justify-center">
        <ButtonLink href="/auth/login" variant="primary" className="px-6 py-3">
          {CALL_TO_ACTION.primaryLabel}
        </ButtonLink>
        <ButtonLink variant="secondary" href="/matches" className="px-6 py-3">
          Explore AI Match Center
        </ButtonLink>
      </div>
    </section>
  );
}
