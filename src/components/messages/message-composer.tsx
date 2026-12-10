"use client";

import { useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import { Send } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { FormFeedback } from "@/components/auth/form-feedback";
import { MESSAGE_MAX_LENGTH, SUGGESTED_MESSAGES } from "@/components/messages/types";

interface MessageComposerProps {
  sending: boolean;
  /** Last send error (e.g. a Trust & Safety block), shown inline. */
  error: string;
  /** Resolves `true` when the message was accepted. */
  onSend: (text: string) => Promise<boolean>;
}

/**
 * Message input with quick-reply suggestions. Focus stays in the input after
 * sending or picking a suggestion so keyboard users can keep typing.
 */
export function MessageComposer({ sending, error, onSend }: MessageComposerProps): ReactElement {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const canSend = !sending && draft.trim().length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canSend) return;
    const accepted = await onSend(draft.trim());
    if (accepted) setDraft("");
    inputRef.current?.focus();
  }

  function applySuggestion(text: string): void {
    setDraft(text);
    inputRef.current?.focus();
  }

  return (
    <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
      <div role="group" aria-label="Suggested replies" className="flex flex-wrap gap-1.5">
        {SUGGESTED_MESSAGES.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => applySuggestion(suggestion)}
            className="min-h-6 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-violet-500/20 border border-slate-200 dark:border-white/10 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            {suggestion}
          </button>
        ))}
      </div>

      <FormFeedback id={errorId} message={error} />

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          name="message"
          aria-label="Message"
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          maxLength={MESSAGE_MAX_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a privacy-safe message..."
          className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-4 py-2.5 text-sm placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        />
        <GradientButton
          type="submit"
          aria-disabled={!canSend || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {sending ? "Sending…" : "Send"}
        </GradientButton>
      </form>
    </div>
  );
}
