"use client";

import React from "react";
import { GlassCard, focusRingClassName } from "@/components/ui";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import { cn } from "@/lib/utils";
import type { AdminLocation } from "@/types/admin";
import { AddLocationForm } from "./add-location-form";
import { mutedTextClassName } from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface LocationsTabProps {
  locations: readonly AdminLocation[];
  busy: boolean;
  onAction: RunAdminAction;
}

function LocationCard({
  location,
  busy,
  onAction,
}: {
  location: AdminLocation;
  busy: boolean;
  onAction: RunAdminAction;
}): React.ReactElement {
  const nextLabel = location.isSafeHub ? "make it a standard location" : "mark it as a safe hub";
  return (
    <GlassCard as="li" className="flex items-center justify-between gap-2 p-4">
      <div>
        <h3 className="text-sm font-bold">{location.name}</h3>
        <p className={cn("text-xs", mutedTextClassName)}>
          {location.zone}
          {location.buildingCode ? ` · ${location.buildingCode}` : ""}
          {location.isActive ? "" : " · Inactive"}
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void onAction(
            {
              action: ADMIN_ACTIONS.TOGGLE_LOCATION,
              locationId: location.id,
              isSafeHub: !location.isSafeHub,
            },
            `${location.name} is now ${location.isSafeHub ? "a standard location" : "a safe hub"}`
          )
        }
        className={cn(
          "inline-flex min-h-8 shrink-0 cursor-pointer items-center rounded-full px-3 py-1 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-50",
          focusRingClassName,
          location.isSafeHub
            ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
            : "border border-slate-300 bg-slate-900/[0.06] text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300"
        )}
      >
        {location.isSafeHub ? "Safe Hub" : "Standard"}
        <span className="sr-only">
          {" "}
          — {location.name}. Activate to {nextLabel}.
        </span>
      </button>
    </GlassCard>
  );
}

/** Campus locations and safe handover hubs, with an "add location" form. */
export function LocationsTab({ locations, busy, onAction }: LocationsTabProps): React.ReactElement {
  return (
    <div className="space-y-4">
      <AddLocationForm busy={busy} onAction={onAction} />
      <ul aria-label="Campus locations" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {locations.map((location) => (
          <LocationCard key={location.id} location={location} busy={busy} onAction={onAction} />
        ))}
      </ul>
    </div>
  );
}
