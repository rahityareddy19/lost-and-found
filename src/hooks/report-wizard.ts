"use client";

import { useState, type FormEvent } from "react";
import type { UploadedImageMeta } from "@/components/image-uploader";
import { useAuth } from "@/components/auth-provider";
import {
  IMAGES_FIELD,
  type CampusMeta,
  type FieldBinder,
  type FieldErrors,
  type ReportFormValues,
  type ReportWizardConfig,
  type SubmittedReportView,
  type ValidationAttempt,
} from "@/components/report/report-types";
import {
  collectFieldErrors,
  findFirstInvalidStep,
  hasErrors,
  pickErrors,
  withoutError,
} from "@/components/report/report-validation";
import { useToast } from "@/components/toast-provider";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { useCampusMeta, type CampusMetaStatus } from "./report-campus-meta";

export interface ReportWizard<TForm extends ReportFormValues> {
  step: number;
  isLastStep: boolean;
  form: TForm;
  bind: FieldBinder<TForm>;
  images: UploadedImageMeta[];
  setImages: (next: UploadedImageMeta[]) => void;
  /** Live per-field errors; a field's error clears as soon as it is edited. */
  errors: FieldErrors;
  /** Replaced (new identity) on every failed attempt so focus can follow it. */
  attempt: ValidationAttempt | null;
  submitting: boolean;
  result: SubmittedReportView | null;
  meta: CampusMeta & { status: CampusMetaStatus };
  goBack: () => void;
  /** Jumps back to an already completed step. */
  goToStep: (index: number) => void;
  /** Form submit handler: validates and continues, or submits on the last step. */
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export interface ReportWizardOptions<TForm extends ReportFormValues> {
  /** Runs after a step passes validation, just before the wizard advances. */
  onStepComplete?: (step: number, form: TForm) => void;
}

/**
 * State machine shared by the lost and found report wizards: form state and
 * field bindings, per-step validation with the server schema, campus metadata,
 * and the final submission.
 */
export function useReportWizard<TForm extends ReportFormValues, TResponse>(
  config: ReportWizardConfig<TForm, TResponse>,
  options: ReportWizardOptions<TForm> = {}
): ReportWizard<TForm> {
  const { user } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<TForm>(config.initialForm);
  const [images, setImageList] = useState<UploadedImageMeta[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [attempt, setAttempt] = useState<ValidationAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmittedReportView | null>(null);

  const meta = useCampusMeta((loaded) => setForm((prev) => config.applyMetaDefaults(prev, loaded)));

  const isLastStep = step === config.steps.length - 1;

  function reportProblems(fieldErrors: FieldErrors, formError: string | null): void {
    setErrors(fieldErrors);
    setAttempt({ errors: fieldErrors, formError });
  }

  function moveToStep(index: number): void {
    setStep(index);
    setErrors({});
    setAttempt(null);
  }

  function validateAll(): FieldErrors {
    return collectFieldErrors(config.schema, { ...form, images });
  }

  function goNext(): void {
    const stepErrors = pickErrors(validateAll(), config.steps[step].fields);
    if (hasErrors(stepErrors)) {
      reportProblems(stepErrors, null);
      return;
    }
    options.onStepComplete?.(step, form);
    moveToStep(step + 1);
  }

  async function submit(): Promise<void> {
    if (submitting) return;

    const allErrors = validateAll();
    const invalidStep = findFirstInvalidStep(allErrors, config.steps);
    if (invalidStep !== -1) {
      setStep(invalidStep);
      reportProblems(pickErrors(allErrors, config.steps[invalidStep].fields), null);
      return;
    }
    if (!user) {
      reportProblems(
        {},
        DEMO_MODE_ENABLED
          ? `Please sign in (or use "${config.demoPersona.buttonLabel}") before submitting.`
          : "Please sign in before submitting your report."
      );
      return;
    }

    setSubmitting(true);
    setAttempt(null);
    try {
      const response = await apiFetch<TResponse>(config.endpoint, {
        method: "POST",
        json: { ...form, images },
      });
      const view = config.toResultView(response);
      setResult(view);
      toast({ type: "success", ...config.successToast(view) });
    } catch (err) {
      const message = getErrorMessage(err, config.submitErrorFallback);
      reportProblems({}, message);
      toast({ type: "error", title: "Report not submitted", description: message });
    } finally {
      setSubmitting(false);
    }
  }

  const bind: FieldBinder<TForm> = (name) => ({
    name,
    value: form[name],
    onChange: (value) => {
      setForm((prev) => ({ ...prev, [name]: value }));
      setErrors((prev) => withoutError(prev, name));
    },
  });

  function setImages(next: UploadedImageMeta[]): void {
    setImageList(next);
    setErrors((prev) => withoutError(prev, IMAGES_FIELD));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isLastStep) {
      void submit();
    } else {
      goNext();
    }
  }

  return {
    step,
    isLastStep,
    form,
    bind,
    images,
    setImages,
    errors,
    attempt,
    submitting,
    result,
    meta,
    goBack: () => {
      if (step > 0) moveToStep(step - 1);
    },
    goToStep: (index) => {
      if (index >= 0 && index < step) moveToStep(index);
    },
    handleSubmit,
  };
}
