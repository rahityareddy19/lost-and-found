"use client";

import { useId, useState, type FormEvent, type ReactElement } from "react";
import { CalendarClock, MapPin } from "lucide-react";
import { SecondaryButton } from "@/components/ui";
import {
  DEFAULT_HANDOVER_TIME,
  DEFAULT_SAFE_HUB,
  HANDOVER_TIME_MAX_LENGTH,
  type RecoveryUpdate,
  type SafeHub,
} from "@/components/recovery/types";

const LABEL_CLASSES = "block text-xs font-semibold text-slate-700 dark:text-slate-300";
const CONTROL_CLASSES =
  "w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/70 px-3 py-2 text-xs placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";

interface HandoverPlannerProps {
  safeHubs: SafeHub[];
  initialLocation: string | null;
  initialTime: string | null;
  /** When set, saving is unavailable and this explains why. */
  disabledReason?: string;
  /** Resolves `true` when the plan was saved. */
  onSave: (update: RecoveryUpdate) => Promise<boolean>;
}

/** Form to pick a staffed Campus Safe Hub and a preferred handover time. */
export function HandoverPlanner({
  safeHubs,
  initialLocation,
  initialTime,
  disabledReason,
  onSave,
}: HandoverPlannerProps): ReactElement {
  const ids = useId();
  const [location, setLocation] = useState(
    initialLocation || safeHubs[0]?.name || DEFAULT_SAFE_HUB
  );
  const [time, setTime] = useState(initialTime || DEFAULT_HANDOVER_TIME);
  const [saving, setSaving] = useState(false);
  const knownHub = safeHubs.some((hub) => hub.name === location);
  const blocked = saving || Boolean(disabledReason);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (blocked) return;
    setSaving(true);
    await onSave({ handoverLocation: location, handoverTime: time.trim() });
    setSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={`${ids}-title`}
      aria-busy={saving || undefined}
      className="space-y-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-4"
    >
      <h3
        id={`${ids}-title`}
        className="text-xs font-bold uppercase text-cyan-700 dark:text-cyan-400 flex items-center gap-1.5"
      >
        <MapPin className="h-4 w-4" aria-hidden="true" /> Schedule Safe Hub Handover
      </h3>

      <div className="space-y-1">
        <label htmlFor={`${ids}-location`} className={LABEL_CLASSES}>
          Safe Hub location
        </label>
        <select
          id={`${ids}-location`}
          required
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className={CONTROL_CLASSES}
        >
          {!knownHub && <option value={location}>{location}</option>}
          {safeHubs.map((hub) => (
            <option key={hub.id} value={hub.name}>
              {hub.name} ({hub.zone} — Staffed Safe Hub)
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor={`${ids}-time`} className={LABEL_CLASSES}>
          Preferred handover time
        </label>
        <div className="flex items-center gap-2">
          <CalendarClock
            className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0"
            aria-hidden="true"
          />
          <input
            id={`${ids}-time`}
            type="text"
            required
            autoComplete="off"
            maxLength={HANDOVER_TIME_MAX_LENGTH}
            aria-describedby={`${ids}-time-hint`}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`flex-1 ${CONTROL_CLASSES}`}
          />
        </div>
        <p id={`${ids}-time-hint`} className="text-xs text-slate-600 dark:text-slate-400">
          Day and time, e.g. Fri 2:00 PM.
        </p>
      </div>

      {disabledReason && (
        <p id={`${ids}-locked`} className="text-xs text-amber-800 dark:text-amber-300">
          {disabledReason}
        </p>
      )}
      <SecondaryButton
        type="submit"
        aria-disabled={blocked || undefined}
        aria-describedby={disabledReason ? `${ids}-locked` : undefined}
        className="w-full text-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Safe Handover Plan"}
      </SecondaryButton>
    </form>
  );
}
