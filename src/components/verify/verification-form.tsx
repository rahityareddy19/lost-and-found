"use client";

import { useId, useState, type FormEvent, type ReactElement } from "react";
import { GradientButton } from "@/components/ui";
import { FormFeedback } from "@/components/auth/form-feedback";
import {
  ANSWER_MAX_LENGTH,
  type VerificationAnswer,
  type VerificationQuestion,
} from "@/components/verify/types";

interface VerificationFormProps {
  questions: VerificationQuestion[];
  submitting: boolean;
  /** Server or validation error, announced and linked to the answers. */
  error: string;
  onSubmit: (answers: VerificationAnswer[]) => void;
}

/**
 * Ownership challenge: each question is a `<label>` bound to its textarea,
 * with the hint (and any error) wired through `aria-describedby`.
 */
export function VerificationForm({
  questions,
  submitting,
  error,
  onSubmit,
}: VerificationFormProps): ReactElement {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  const [answers, setAnswers] = useState<Record<string, string>>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (submitting) return;
    onSubmit(questions.map((q) => ({ questionId: q.id, answer: (answers[q.id] ?? "").trim() })));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting || undefined}>
      <FormFeedback id={errorId} message={error} />

      {questions.map((q, idx) => {
        const fieldId = `${baseId}-answer-${idx}`;
        const hintId = `${fieldId}-hint`;
        const describedBy = [q.hint ? hintId : null, error ? errorId : null]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={q.id}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4 space-y-2"
          >
            <label htmlFor={fieldId} className="text-sm font-semibold block">
              {idx + 1}. {q.questionText}
            </label>
            {q.hint && (
              <p id={hintId} className="text-xs text-slate-600 dark:text-slate-400">
                Hint: {q.hint}
              </p>
            )}
            <textarea
              id={fieldId}
              name={`answer-${idx + 1}`}
              rows={2}
              required
              autoComplete="off"
              maxLength={ANSWER_MAX_LENGTH}
              aria-describedby={describedBy || undefined}
              aria-invalid={error && !(answers[q.id] ?? "").trim() ? true : undefined}
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              placeholder="Enter specific private details..."
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2 text-sm placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            />
          </div>
        );
      })}

      <GradientButton
        type="submit"
        aria-disabled={submitting || undefined}
        className="w-full py-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {submitting ? "Evaluating with Verification Agent..." : "Submit Verification Answers"}
      </GradientButton>
    </form>
  );
}
