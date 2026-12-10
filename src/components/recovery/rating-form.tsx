"use client";

import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Star } from "lucide-react";
import { SecondaryButton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { RECOVERY_STAGE } from "@/lib/constants";
import { FEEDBACK_MAX_LENGTH, MAX_RATING, type RecoveryUpdate } from "@/components/recovery/types";

const RATING_VALUES = Array.from({ length: MAX_RATING }, (_, i) => i + 1);

interface RatingFormProps {
  initialRating: number | null;
  initialFeedback: string | null;
  /** Resolves `true` when the rating was saved and the case closed. */
  onSubmit: (update: RecoveryUpdate) => Promise<boolean>;
}

/**
 * Star rating as a native radio group (arrow-key navigable, each option
 * named "N stars") plus optional feedback; submitting closes the case.
 */
export function RatingForm({
  initialRating,
  initialFeedback,
  onSubmit,
}: RatingFormProps): ReactElement {
  const ids = useId();
  const [rating, setRating] = useState(initialRating ?? MAX_RATING);
  const [feedback, setFeedback] = useState(initialFeedback ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    await onSubmit({ rating, feedback: feedback.trim(), stage: RECOVERY_STAGE.CASE_CLOSED });
    setSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={saving || undefined}
      className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10"
    >
      <fieldset>
        <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Rate your recovery experience
        </legend>
        <div className="mt-1 flex items-center gap-1">
          {RATING_VALUES.map((value) => (
            <label
              key={value}
              className="inline-flex h-6 w-6 items-center justify-center rounded cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet-500"
            >
              <input
                type="radio"
                name={`${ids}-rating`}
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                className="sr-only"
              />
              <Star
                aria-hidden="true"
                className={cn(
                  "h-4 w-4",
                  value <= rating ? "fill-amber-400 text-amber-500" : "text-slate-500"
                )}
              />
              <span className="sr-only">
                {value} {value === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label
        htmlFor={`${ids}-feedback`}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        Feedback (optional)
      </label>
      <input
        id={`${ids}-feedback`}
        type="text"
        autoComplete="off"
        maxLength={FEEDBACK_MAX_LENGTH}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder="Rate your campus recovery experience..."
        className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/70 px-3 py-1.5 text-xs placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      />
      <SecondaryButton
        type="submit"
        aria-disabled={saving || undefined}
        className="w-full text-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {saving ? "Closing case…" : "Submit Rating & Close Case"}
      </SecondaryButton>
    </form>
  );
}
