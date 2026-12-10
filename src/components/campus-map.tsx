"use client";

import React from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CampusLocNode {
  id: string;
  name: string;
  buildingCode?: string | null;
  zone: string;
  mapX: number;
  mapY: number;
  isSafeHub: boolean;
}

export function CampusMapSelector({
  locations,
  selectedId,
  onSelect,
}: {
  locations: CampusLocNode[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const selected = locations.find((l) => l.id === selectedId);

  return (
    <div className="space-y-3">
      <div className="relative w-full h-64 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900/90">
        {/* Stylized Campus Quad Map SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-55"
        >
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path
                d="M 10 0 L 0 0 0 10"
                fill="none"
                stroke="rgba(148,163,184,0.18)"
                strokeWidth="0.4"
              />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#grid)" />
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

        {locations.map((loc) => {
          const active = loc.id === selectedId;
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => onSelect(loc.id)}
              style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center cursor-pointer focus:outline-none",
                active ? "z-20" : "z-10"
              )}
              title={`${loc.name} (${loc.zone})`}
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-full transition-all shadow-lg",
                  active
                    ? "h-8 w-8 gradient-brand text-white ring-4 ring-pink-500/30 scale-110"
                    : loc.isSafeHub
                    ? "h-6 w-6 bg-emerald-500/90 text-white hover:scale-110"
                    : "h-6 w-6 bg-slate-700/90 border border-white/30 text-slate-100 hover:bg-violet-500"
                )}
              >
                {loc.isSafeHub ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" />
                )}
              </span>
              <span
                className={cn(
                  "mt-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap backdrop-blur-md",
                  active
                    ? "bg-violet-600 text-white"
                    : "bg-slate-950/80 text-slate-200 opacity-85 group-hover:opacity-100"
                )}
              >
                {loc.buildingCode || loc.name.split(" ")[0]}
              </span>
            </button>
          );
        })}

        <div className="absolute bottom-2 left-2 flex items-center gap-3 rounded-xl bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md border border-white/10">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Safe Hub
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Campus Zone
          </span>
        </div>
      </div>

      {selected && (
        <div className="flex items-center justify-between rounded-xl border border-violet-500/25 bg-violet-500/10 px-3.5 py-2 text-xs">
          <div>
            <span className="font-semibold text-violet-300">{selected.name}</span>
            <span className="text-slate-400"> · {selected.zone}</span>
          </div>
          {selected.isSafeHub && (
            <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-0.5 font-semibold">
              Recommended Safe Hub
            </span>
          )}
        </div>
      )}
    </div>
  );
}
