"use client";

import React, { useId } from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** A selectable campus location with its position on the stylised map (0-100 %). */
export interface CampusLocNode {
  id: string;
  name: string;
  buildingCode?: string | null;
  zone: string;
  mapX: number;
  mapY: number;
  isSafeHub: boolean;
}

/** Accessible name; includes the visible marker label (WCAG 2.5.3 Label in Name). */
function markerLabel(loc: CampusLocNode): string {
  const code = loc.buildingCode ? ` (${loc.buildingCode})` : "";
  return `${loc.name}${code}, ${loc.zone}${loc.isSafeHub ? ", Safe Hub" : ""}`;
}

/** Short text printed under a marker: building code, else the first word of the name. */
function markerCaption(loc: CampusLocNode): string {
  return loc.buildingCode || loc.name.split(" ")[0];
}

/** Purely decorative quad backdrop; hidden from assistive technology. */
function CampusBackdrop(): React.ReactElement {
  const gridPatternId = useId();
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full opacity-55"
    >
      <defs>
        <pattern id={gridPatternId} width="10" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M 10 0 L 0 0 0 10"
            fill="none"
            stroke="rgba(148,163,184,0.18)"
            strokeWidth="0.4"
          />
        </pattern>
      </defs>
      <rect width="100" height="100" fill={`url(#${gridPatternId})`} />
      <path
        d="M 10 48 Q 50 42 90 50"
        stroke="#8b5cf6"
        strokeOpacity="0.4"
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M 50 10 Q 52 50 48 92"
        stroke="#06b6d4"
        strokeOpacity="0.4"
        strokeWidth="1.2"
        fill="none"
      />
      <circle
        cx="50"
        cy="50"
        r="22"
        fill="rgba(139,92,246,0.08)"
        stroke="rgba(236,72,153,0.25)"
        strokeWidth="0.6"
      />
    </svg>
  );
}

function MapMarker({
  loc,
  active,
  onSelect,
}: {
  loc: CampusLocNode;
  active: boolean;
  onSelect: (id: string) => void;
}): React.ReactElement {
  const Icon = loc.isSafeHub ? ShieldCheck : MapPin;
  return (
    <button
      type="button"
      onClick={() => onSelect(loc.id)}
      aria-label={markerLabel(loc)}
      aria-pressed={active}
      style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
      className={cn(
        "group absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center rounded-lg",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        active ? "z-20" : "z-10"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center rounded-full shadow-lg motion-safe:transition-all",
          active
            ? "gradient-brand h-8 w-8 scale-110 text-white ring-4 ring-pink-500/30"
            : loc.isSafeHub
              ? "h-6 w-6 bg-emerald-600 text-white motion-safe:group-hover:scale-110"
              : "h-6 w-6 border border-white/30 bg-slate-700 text-slate-100 group-hover:bg-violet-600"
        )}
      >
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium backdrop-blur-md",
          active ? "bg-violet-700 text-white" : "bg-slate-950/85 text-slate-100"
        )}
      >
        {markerCaption(loc)}
      </span>
    </button>
  );
}

function MapLegend(): React.ReactElement {
  return (
    <div className="absolute bottom-2 left-2 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-md">
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Safe Hub
      </span>
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Campus Zone
      </span>
    </div>
  );
}

export interface CampusMapSelectorProps {
  locations: CampusLocNode[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * Clickable campus map. Each marker is a toggle button (`aria-pressed`) named
 * after its location; the current selection is announced in a status region.
 * Pair it with a labelled `<select>` as the list-based equivalent.
 */
export function CampusMapSelector({
  locations,
  selectedId,
  onSelect,
}: CampusMapSelectorProps): React.ReactElement {
  const instructionsId = useId();
  const selected = locations.find((loc) => loc.id === selectedId);

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Campus locations"
        aria-describedby={instructionsId}
        className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 dark:border-white/10"
      >
        <p id={instructionsId} className="sr-only">
          Choose a marker to set the location. The campus location list offers the same choices.
        </p>
        <CampusBackdrop />
        {locations.map((loc) => (
          <MapMarker key={loc.id} loc={loc} active={loc.id === selectedId} onSelect={onSelect} />
        ))}
        <MapLegend />
      </div>

      <div role="status" aria-live="polite">
        {selected && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3.5 py-2 text-xs">
            <p>
              <span className="sr-only">Selected location: </span>
              <span className="font-semibold text-violet-800 dark:text-violet-300">
                {selected.name}
              </span>
              <span className="text-slate-600 dark:text-slate-400"> · {selected.zone}</span>
            </p>
            {selected.isSafeHub && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300">
                Recommended Safe Hub
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
