"use client";

import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { RatingForm } from "@/components/recovery/rating-form";
import type { RecoveryCaseRow, RecoveryUpdate } from "@/components/recovery/types";

export type CaseRole = "owner" | "finder" | null;

interface ReturnConfirmationProps {
  recoveryCase: RecoveryCaseRow;
  /** The viewer's part in the case; `null` for staff who are not participants. */
  role: CaseRole;
  ownershipVerified: boolean;
  onUpdate: (update: RecoveryUpdate, successMessage: string) => Promise<boolean>;
}

function ConfirmationStatus({
  party,
  confirmed,
}: {
  party: string;
  confirmed: boolean;
}): ReactElement {
  const Icon = confirmed ? CheckCircle2 : Circle;
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1",
        confirmed
          ? "font-semibold text-emerald-800 dark:text-emerald-300"
          : "text-slate-700 dark:text-slate-400"
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {party}: {confirmed ? "Confirmed" : "Pending"}
    </li>
  );
}

/**
 * Dual-party handover checklist. Only the owner/finder may confirm (after
 * ownership is verified), and only the owner rates and closes the case once
 * both parties have confirmed.
 */
export function ReturnConfirmation({
  recoveryCase: rc,
  role,
  ownershipVerified,
  onUpdate,
}: ReturnConfirmationProps): ReactElement {
  const ids = useId();
  const [confirming, setConfirming] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const focusStatusOnRender = useRef(false);
  const userConfirmed =
    role === "owner" ? rc.ownerConfirmed : role === "finder" ? rc.finderConfirmed : false;
  const bothConfirmed = rc.ownerConfirmed && rc.finderConfirmed;
  const confirmBlocked = confirming || !ownershipVerified;

  // The confirm button unmounts once the server records the confirmation;
  // move focus to the status text that replaces it.
  useEffect(() => {
    if (!userConfirmed || !focusStatusOnRender.current) return;
    focusStatusOnRender.current = false;
    statusRef.current?.focus();
  }, [userConfirmed]);

  async function confirmHandover(): Promise<void> {
    if (confirmBlocked) return;
    setConfirming(true);
    focusStatusOnRender.current = await onUpdate(
      { confirmHandover: true },
      "Handover confirmation recorded!"
    );
    setConfirming(false);
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 flex flex-col justify-between"
    >
      <div className="space-y-2">
        <h3
          id={`${ids}-title`}
          className="text-xs font-bold uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Dual-Party Return Confirmation
        </h3>
        <ul aria-label="Handover confirmations" className="flex flex-wrap gap-3 text-xs">
          <ConfirmationStatus party="Owner" confirmed={rc.ownerConfirmed} />
          <ConfirmationStatus party="Finder" confirmed={rc.finderConfirmed} />
        </ul>
      </div>

      <div className="space-y-2">
        {role && !userConfirmed && (
          <>
            {!ownershipVerified && (
              <p id={`${ids}-locked`} className="text-xs text-amber-800 dark:text-amber-300">
                Ownership must be verified before the handover can be confirmed.
              </p>
            )}
            <GradientButton
              type="button"
              aria-disabled={confirmBlocked || undefined}
              aria-describedby={!ownershipVerified ? `${ids}-locked` : undefined}
              onClick={() => void confirmHandover()}
              className="w-full text-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              {confirming
                ? "Recording confirmation…"
                : role === "owner"
                  ? "Confirm I Received the Item"
                  : "Confirm I Handed Over the Item"}
            </GradientButton>
          </>
        )}

        {role && userConfirmed && (
          <p
            ref={statusRef}
            tabIndex={-1}
            className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold focus:outline-none"
          >
            {bothConfirmed
              ? "Both parties confirmed the handover."
              : "You confirmed the handover. Waiting on the other party."}
          </p>
        )}

        {!role && (
          <p className="text-xs text-slate-700 dark:text-slate-300">
            Only the owner and the finder can confirm the handover.
          </p>
        )}

        {role === "owner" && bothConfirmed && (
          <RatingForm
            initialRating={rc.rating}
            initialFeedback={rc.feedback}
            onSubmit={(update) => onUpdate(update, "Recovery case closed with rating!")}
          />
        )}
        {role === "finder" && bothConfirmed && (
          <p className="text-xs text-slate-700 dark:text-slate-300">
            Waiting for the owner to rate the recovery and close the case.
          </p>
        )}
      </div>
    </section>
  );
}
