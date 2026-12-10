"use client";

import React, { useId, useState } from "react";
import { MapPinPlus } from "lucide-react";
import { GlassCard, GradientButton } from "@/components/ui";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import { fieldClassName, labelClassName, panelHeadingClassName } from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface NewLocation {
  name: string;
  zone: string;
  buildingCode: string;
  isSafeHub: boolean;
}

const EMPTY_LOCATION: NewLocation = {
  name: "",
  zone: "North Quad",
  buildingCode: "",
  isSafeHub: true,
};

/** Must mirror the server's minimum label length (see adminActionSchema). */
const MIN_LABEL_LENGTH = 2;

function TextField({
  label,
  value,
  placeholder,
  maxLength,
  required = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  required?: boolean;
  onChange: (value: string) => void;
}): React.ReactElement {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClassName}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={fieldClassName}
      />
    </div>
  );
}

/** Adds a campus location or safe handover hub to the admin's institution. */
export function AddLocationForm({
  busy,
  onAction,
}: {
  busy: boolean;
  onAction: RunAdminAction;
}): React.ReactElement {
  const headingId = useId();
  const safeHubId = useId();
  const [draft, setDraft] = useState<NewLocation>(EMPTY_LOCATION);
  const update = (patch: Partial<NewLocation>): void => setDraft((d) => ({ ...d, ...patch }));
  const canSubmit =
    draft.name.trim().length >= MIN_LABEL_LENGTH && draft.zone.trim().length >= MIN_LABEL_LENGTH;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!canSubmit) return;
    const ok = await onAction(
      {
        action: ADMIN_ACTIONS.CREATE_LOCATION,
        name: draft.name.trim(),
        zone: draft.zone.trim(),
        buildingCode: draft.buildingCode.trim() || undefined,
        isSafeHub: draft.isSafeHub,
      },
      `Campus location "${draft.name.trim()}" added`
    );
    if (ok) setDraft(EMPTY_LOCATION);
  };

  return (
    <GlassCard as="section" aria-labelledby={headingId} className="space-y-3 p-5">
      <h3 id={headingId} className={panelHeadingClassName}>
        <MapPinPlus aria-hidden="true" className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
        Add Campus Location / Safe Hub
      </h3>
      <form onSubmit={handleSubmit} className="grid items-end gap-3 sm:grid-cols-5">
        <TextField
          label="Building / hub name"
          value={draft.name}
          placeholder="e.g., Bio Sciences Lobby"
          maxLength={80}
          required
          onChange={(name) => update({ name })}
        />
        <TextField
          label="Zone"
          value={draft.zone}
          placeholder="e.g., North Quad"
          maxLength={60}
          required
          onChange={(zone) => update({ zone })}
        />
        <TextField
          label="Building code"
          value={draft.buildingCode}
          placeholder="e.g., BIO"
          maxLength={12}
          onChange={(buildingCode) => update({ buildingCode })}
        />
        <div className="flex min-h-9 items-center gap-2">
          <input
            id={safeHubId}
            type="checkbox"
            checked={draft.isSafeHub}
            onChange={(e) => update({ isSafeHub: e.target.checked })}
            className="h-4 w-4 accent-emerald-600"
          />
          <label htmlFor={safeHubId} className={labelClassName}>
            Safe handover hub
          </label>
        </div>
        <GradientButton type="submit" disabled={busy || !canSubmit} className="min-h-9 text-xs">
          Add Location
        </GradientButton>
      </form>
    </GlassCard>
  );
}
