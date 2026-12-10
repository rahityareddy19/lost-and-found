"use client";

import React from "react";
import { Lock } from "lucide-react";
import type { IntakePreviewState } from "@/hooks/report-intake-preview";
import { PREFERRED_CONTACT, type PreferredContact } from "@/lib/constants";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
  type SelectOption,
} from "./form-field";
import { IntakePreviewPanel } from "./intake-preview-panel";
import { ItemDetailsStep } from "./item-details-step";
import type { LostReportForm } from "./lost-report-config";
import type { FieldBinder } from "./report-types";

const CONTACT_LABELS: Record<PreferredContact, string> = {
  IN_APP: "Privacy-Safe In-App Messaging (Recommended)",
  EMAIL: "Campus Email (only after verification)",
  PHONE: "Phone (only after verification)",
};

const CONTACT_OPTIONS: ReadonlyArray<SelectOption<PreferredContact>> = PREFERRED_CONTACT.map(
  (value) => ({ value, label: CONTACT_LABELS[value] })
);

export interface LostItemDetailsStepProps {
  bind: FieldBinder<LostReportForm>;
  /** Requests a live Intake Agent preview for the current description. */
  onTextBlur: () => void;
  intake: Pick<IntakePreviewState, "preview" | "status">;
}

/** Step 1 of the lost wizard: shared item fields plus model, marks, value and the intake preview. */
export function LostItemDetailsStep({
  bind,
  onTextBlur,
  intake,
}: LostItemDetailsStepProps): React.ReactElement {
  return (
    <ItemDetailsStep
      kind="lost"
      fields={{
        title: bind("title"),
        category: bind("category"),
        color: bind("color"),
        brand: bind("brand"),
        description: bind("description"),
      }}
      onTextBlur={onTextBlur}
      afterBrand={
        <TextField field={bind("model")} label="Model" placeholder="e.g., WH-1000XM5, M3 Pro" />
      }
      afterDescription={
        <>
          <TextField
            field={bind("distinctiveMarks")}
            label="Distinctive marks / stickers"
            placeholder="e.g., Fox sticker, engraved initials"
          />
          <TextField
            field={bind("approxValue")}
            label="Approximate value"
            placeholder="e.g., $350"
          />
        </>
      }
    >
      <IntakePreviewPanel preview={intake.preview} status={intake.status} />
    </ItemDetailsStep>
  );
}

/** Final step of the lost wizard: contact preference, consent and confidential notes. */
export function LostContactStep({
  bind,
}: {
  bind: FieldBinder<LostReportForm>;
}): React.ReactElement {
  return (
    <div className="space-y-4">
      <SelectField
        field={bind("preferredContact")}
        label="Preferred contact method"
        options={CONTACT_OPTIONS}
      />

      <CheckboxField
        field={bind("shareContactConsent")}
        label="Consent to share verified contact info after ownership approval"
        description="Your email and phone are never shown publicly. Only verified handover partners can view them if checked."
        className="border-slate-200 bg-white/40 dark:border-white/10 dark:bg-white/[0.03]"
        descriptionClassName="text-slate-600 dark:text-slate-400"
      />

      <TextAreaField
        field={bind("privateNotes")}
        label="Private ownership notes"
        hint="Kept confidential and used only to confirm you are the owner."
        rows={2}
        placeholder="Wallpaper, serial suffix, or items inside..."
      />

      <TextField
        field={bind("rewardInfo")}
        label="Optional reward / thank-you note"
        placeholder="e.g., Coffee voucher & gratitude"
      />

      <p className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
        <Lock aria-hidden="true" className="h-4 w-4 shrink-0" />
        Exact room details and private notes remain hidden from public search.
      </p>
    </div>
  );
}
