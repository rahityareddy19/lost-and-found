"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Filter,
  LayoutGrid,
  List,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  EmptyState,
  GlassCard,
  GradientButton,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { ITEM_CATEGORIES } from "@/lib/validation";
import { formatDateTime } from "@/lib/utils";

interface BrowseItem {
  id: string;
  type: "LOST" | "FOUND";
  reportCode: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  color: string | null;
  publicAreaLabel: string;
  status: string;
  date: string;
  bestMatchConfidence: number | null;
  bestMatchLabel: string | null;
  distanceMeters: number | null;
  images: Array<{ url: string }>;
}

interface LocationOption {
  id: string;
  name: string;
  zone: string;
}

export default function BrowsePage() {
  const [items, setItems] = useState<BrowseItem[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showFilters, setShowFilters] = useState(false);

  const [tab, setTab] = useState<"all" | "lost" | "found" | "resolved">("all");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [locationId, setLocationId] = useState("");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [maxDistance, setMaxDistance] = useState("");
  const [minConfidence, setMinConfidence] = useState("");
  const [sort, setSort] = useState<"recent" | "closest" | "confidence">("recent");

  useEffect(() => {
    fetch("/api/meta")
      .then((r) => r.json())
      .then((d) => {
        if (d.locations) setLocations(d.locations);
      })
      .catch(() => {});
  }, []);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("tab", tab);
      if (q) params.set("q", q);
      if (category) params.set("category", category);
      if (locationId) params.set("locationId", locationId);
      if (color) params.set("color", color);
      if (brand) params.set("brand", brand);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (maxDistance) params.set("maxDistance", maxDistance);
      if (minConfidence) params.set("minConfidence", minConfidence);
      params.set("sort", sort);

      const res = await fetch(`/api/reports?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [
    tab,
    q,
    category,
    locationId,
    color,
    brand,
    dateFrom,
    dateTo,
    maxDistance,
    minConfidence,
    sort,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchItems();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchItems]);

  function resetFilters() {
    setQ("");
    setCategory("");
    setLocationId("");
    setColor("");
    setBrand("");
    setDateFrom("");
    setDateTo("");
    setMaxDistance("");
    setMinConfidence("");
    setSort("recent");
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              Campus Lost &amp; Found Marketplace
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Search active reports with privacy-safe locations and AI-assisted
              match confidence indicators.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/report/lost">
              <GradientButton className="text-xs px-3.5 py-2">
                Report Lost
              </GradientButton>
            </Link>
            <Link href="/report/found">
              <SecondaryButton className="text-xs px-3.5 py-2">
                Report Found
              </SecondaryButton>
            </Link>
          </div>
        </div>

        {/* Search + Tabs + Controls */}
        <GlassCard className="p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by item title, brand, color, sticker, or report code..."
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="text-xs"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
              </SecondaryButton>

              <select
                aria-label="Sort items"
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as "recent" | "closest" | "confidence")
                }
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-3 py-2.5 text-xs font-semibold"
              >
                <option value="recent">Sort: Most Recent</option>
                <option value="closest">Sort: Closest Location</option>
                <option value="confidence">Sort: Highest Match Confidence</option>
              </select>

              <div className="inline-flex rounded-xl border border-slate-300 dark:border-white/15 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  className={`p-2 rounded-lg cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-violet-500 text-white"
                      : "text-slate-400"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  className={`p-2 rounded-lg cursor-pointer ${
                    viewMode === "list"
                      ? "bg-violet-500 text-white"
                      : "text-slate-400"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: "All Items" },
                { id: "lost", label: "Lost Items" },
                { id: "found", label: "Found Items" },
                { id: "resolved", label: "Resolved Items" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "gradient-brand text-white shadow"
                    : "bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-white/15"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Expandable Filter Panel */}
          {showFilters && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-white/10">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-3 py-2 text-xs"
              >
                <option value="">All Categories</option>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-3 py-2 text-xs"
              >
                <option value="">All Campus Locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Color (e.g., Black, Brown)"
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-3 py-2 text-xs"
              />

              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Brand (e.g., Apple, Sony)"
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-3 py-2 text-xs"
              />

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">From:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">To:</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-2.5 py-1.5 text-xs"
                />
              </div>

              <select
                value={maxDistance}
                onChange={(e) => setMaxDistance(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-3 py-2 text-xs"
              >
                <option value="">Any Campus Distance</option>
                <option value="200">Within 200m of selected hub</option>
                <option value="500">Within 500m of selected hub</option>
                <option value="1000">Within 1km of selected hub</option>
              </select>

              <div className="flex gap-2">
                <select
                  value={minConfidence}
                  onChange={(e) => setMinConfidence(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141831] px-3 py-2 text-xs"
                >
                  <option value="">Any AI Confidence</option>
                  <option value="50">50%+ Match Confidence</option>
                  <option value="72">72%+ Strong Match</option>
                </select>
                <SecondaryButton
                  type="button"
                  onClick={resetFilters}
                  className="text-xs px-3 py-1.5"
                >
                  Reset
                </SecondaryButton>
              </div>
            </div>
          )}
        </GlassCard>

        {/* Results */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Filter className="h-7 w-7" />}
            title="No matching reports found"
            description="Try clearing a filter or searching with broader keywords."
            action={
              <SecondaryButton onClick={resetFilters}>
                Clear All Filters
              </SecondaryButton>
            }
          />
        ) : viewMode === "grid" ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item) => (
              <GlassCard
                key={item.id}
                hover
                className="p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-900 border border-white/10">
                    <img
                      src={item.images[0]?.url || "/demo-items/backpack.svg"}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                      <StatusBadge status={item.type} />
                      {item.status === "RESOLVED" && (
                        <StatusBadge status="RESOLVED" />
                      )}
                    </div>
                    {item.bestMatchConfidence !== null && (
                      <div className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-950/85 border border-violet-400/40 px-2.5 py-0.5 text-[11px] font-bold text-violet-200 flex items-center gap-1 backdrop-blur">
                        <Sparkles className="h-3 w-3 text-pink-400" />
                        {item.bestMatchConfidence}% AI Match
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-cyan-400">
                        {item.category}
                      </span>
                      <span className="font-mono">{item.reportCode}</span>
                    </div>
                    <h3 className="text-base font-bold line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                      <span className="truncate">{item.publicAreaLabel}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                      <span>{formatDateTime(item.date)}</span>
                      {item.distanceMeters !== null && (
                        <span className="text-cyan-400">
                          · ~{item.distanceMeters}m away
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <Link href={`/items/${item.id}`} className="block">
                  <SecondaryButton className="w-full text-xs">
                    View Details
                  </SecondaryButton>
                </Link>
              </GlassCard>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <GlassCard
                key={item.id}
                hover
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={item.images[0]?.url || "/demo-items/backpack.svg"}
                    alt={item.title}
                    className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-900"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.type} />
                      <StatusBadge status={item.status} />
                      <span className="text-xs text-cyan-400 font-semibold">
                        {item.category}
                      </span>
                      {item.bestMatchConfidence !== null && (
                        <span className="text-xs font-semibold text-pink-400">
                          {item.bestMatchConfidence}% AI-Assisted Fit
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold truncate">{item.title}</h3>
                    <p className="text-xs text-slate-400 truncate">
                      {item.publicAreaLabel} · {formatDateTime(item.date)}
                    </p>
                  </div>
                </div>
                <Link href={`/items/${item.id}`} className="shrink-0">
                  <SecondaryButton className="text-xs">View Details</SecondaryButton>
                </Link>
              </GlassCard>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
