"use client";

import React, { useEffect, useId, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FilePlus2,
  SearchCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { GlassCard, GradientButton, LiveRegion, SecondaryButton } from "@/components/ui";
import { useDemoSignIn } from "@/hooks/report-demo-sign-in";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import type { ReportWizard } from "@/hooks/report-wizard";
import { cn } from "@/lib/utils";
import { ErrorSummary } from "./error-summary";
import { ReportFormProvider } from "./report-form-context";
import type { DemoPersona, ReportFormValues, ReportKind, ReportWizardConfig } from "./report-types";
import { Stepper } from "./stepper";

const KIND_EYEBROW: Record<ReportKind, { icon: LucideIcon; className: string }> = {
  lost: { icon: FilePlus2, className: "text-rose-700 dark:text-rose-400" },
  found: { icon: SearchCheck, className: "text-cyan-700 dark:text-cyan-400" },
};

/** Offered to signed-out visitors once the session check has finished (demo deployments only). */
function DemoSignInButton({ persona }: { persona: DemoPersona }): React.ReactElement | null {
  const { user, authLoading } = useAuth();
  const { signIn, signingIn } = useDemoSignIn(persona);
  if (authLoading || user) return null;

  return (
    <SecondaryButton
      type="button"
      aria-disabled={signingIn || undefined}
      onClick={() => {
        if (!signingIn) void signIn();
      }}
      className="text-xs"
    >
      {persona.buttonLabel}
    </SecondaryButton>
  );
}

interface WizardNavigationProps {
  canGoBack: boolean;
  isLastStep: boolean;
  submitting: boolean;
  submitLabel: string;
  submittingLabel: string;
  onBack: () => void;
}

/** Back / Continue / Submit row; Continue and Submit submit the surrounding form. */
function WizardNavigation({
  canGoBack,
  isLastStep,
  submitting,
  submitLabel,
  submittingLabel,
  onBack,
}: WizardNavigationProps): React.ReactElement {
  return (
    <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-white/10">
      <SecondaryButton type="button" disabled={!canGoBack} onClick={onBack}>
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back
      </SecondaryButton>
      {isLastStep ? (
        <GradientButton type="submit" aria-disabled={submitting || undefined}>
          {submitting ? submittingLabel : submitLabel}
          <Sparkles aria-hidden="true" className="h-4 w-4" />
        </GradientButton>
      ) : (
        <GradientButton type="submit">
          Continue <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </GradientButton>
      )}
    </div>
  );
}

export interface ReportWizardLayoutProps<TForm extends ReportFormValues, TResponse> {
  config: ReportWizardConfig<TForm, TResponse>;
  wizard: ReportWizard<TForm>;
  /** Body of the current step. */
  children: React.ReactNode;
}

/**
 * Shared chrome for the report wizards: page heading, stepper, error summary,
 * step heading and navigation. Focus moves to the step heading when the step
 * changes, and to the first invalid field (or the summary) after a failed attempt.
 */
export function ReportWizardLayout<TForm extends ReportFormValues, TResponse>({
  config,
  wizard,
  children,
}: ReportWizardLayoutProps<TForm, TResponse>): React.ReactElement {
  const idPrefix = useId();
  const headingId = `${idPrefix}-heading`;
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const stepPanelRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusedStep = useRef(wizard.step);
  const { step, attempt } = wizard;
  const stepTitles = config.steps.map((s) => s.title);
  const eyebrow = KIND_EYEBROW[config.kind];
  const EyebrowIcon = eyebrow.icon;

  useEffect(() => {
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    stepHeadingRef.current?.focus();
  }, [step]);

  // Declared after the step effect so it wins when a submit jumps to an earlier step.
  useEffect(() => {
    if (!attempt) return;
    const firstInvalid = stepPanelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? summaryRef.current)?.focus();
  }, [attempt]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-semibold",
              eyebrow.className
            )}
          >
            <EyebrowIcon aria-hidden="true" className="h-4 w-4" /> Step {step + 1} of{" "}
            {stepTitles.length}
          </p>
          <h1 id={headingId} className="mt-0.5 text-2xl font-bold sm:text-3xl">
            {config.heading}
          </h1>
        </div>
        {DEMO_MODE_ENABLED && <DemoSignInButton persona={config.demoPersona} />}
      </div>

      <Stepper steps={stepTitles} current={step} onStepSelect={wizard.goToStep} />

      <ReportFormProvider idPrefix={idPrefix} errors={wizard.errors}>
        <GlassCard className="p-6 sm:p-8">
          <form
            noValidate
            aria-labelledby={headingId}
            aria-busy={wizard.submitting}
            onSubmit={wizard.handleSubmit}
            className="space-y-5"
          >
            <ErrorSummary ref={summaryRef} attempt={attempt} />
            <div ref={stepPanelRef} className="space-y-4">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="text-lg font-bold">
                {stepTitles[step]}
              </h2>
              {children}
            </div>
            <WizardNavigation
              canGoBack={step > 0}
              isLastStep={wizard.isLastStep}
              submitting={wizard.submitting}
              submitLabel={config.submitLabel}
              submittingLabel={config.submittingLabel}
              onBack={wizard.goBack}
            />
          </form>
        </GlassCard>
      </ReportFormProvider>

      <LiveRegion>{wizard.submitting ? config.submittingLabel : ""}</LiveRegion>
    </div>
  );
}
