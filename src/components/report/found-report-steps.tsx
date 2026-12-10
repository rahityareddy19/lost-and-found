"use client";

import React from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { CheckboxField, TextAreaField, TextField } from "./form-field";
import type { FoundReportForm } from "./found-report-config";
import { ItemDetailsStep } from "./item-details-step";
import type { FieldBinder } from "./report-types";

/** Step 1 of the found wizard: shared item fields plus public traits and the sealed verification secret. */
export function FoundItemDetailsStep({
  bind,
}: {
  bind: FieldBinder<FoundReportForm>;
}): React.ReactElement {
  return (
    <ItemDetailsStep
      kind="found"
      fields={{
        title: bind("title"),
        category: bind("category"),
        color: bind("color"),
        brand: bind("brand"),
        description: bind("description"),
      }}
      afterBrand={
        <TextField
          field={bind("visibleDetails")}
          label="Safe visible identifying details (public)"
          placeholder="General outer traits only (avoid revealing secrets)"
        />
      }
    >
      <TextAreaField
        field={bind("privateVerification")}
        required
        rows={2}
        label={
          <>
            <Lock aria-hidden="true" className="h-4 w-4 shrink-0" />
            Private ownership verification details
          </>
        }
        hint="Never shown publicly. Enter hidden details only the true owner knows (e.g., sticker text, initials inside wallet, lock screen wallpaper, cards inside)."
        placeholder="e.g., Orange fox sticker, Mt. Rainier lock screen, username mayalin"
        className="space-y-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4"
        labelClassName="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300"
        hintClassName="text-slate-700 dark:text-slate-300"
        controlClassName="border-amber-500/30 bg-slate-950/60 text-white dark:border-amber-500/30 dark:bg-slate-950/60"
      />
    </ItemDetailsStep>
  );
}

/** Final step of the found wizard: where the item is now and how to hand it over safely. */
export function FoundCustodyStep({
  bind,
}: {
  bind: FieldBinder<FoundReportForm>;
}): React.ReactElement {
  return (
    <div className="space-y-4">
      <TextField
        field={bind("custodyLocation")}
        label="Current item custody location"
        required
        placeholder="e.g., Turned in to Central Science Library Front Desk"
      />
      <TextField
        field={bind("handoverPreference")}
        label="Safe handover preferences"
        required
        placeholder="e.g., Meet at Main Campus Security Desk between 10am-5pm"
      />
      <CheckboxField
        field={bind("canDeliverToSecurity")}
        label={
          <>
            <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />I can deliver this item
            to Campus Security or an authorized Safe Hub desk
          </>
        }
        description="Recommended for laptops, wallets, ID cards, and high-value items."
        accentClassName="accent-emerald-600"
        className="border-emerald-500/30 bg-emerald-500/10"
        labelClassName="text-emerald-800 dark:text-emerald-300"
        descriptionClassName="text-slate-700 dark:text-slate-300"
      />
    </div>
  );
}
