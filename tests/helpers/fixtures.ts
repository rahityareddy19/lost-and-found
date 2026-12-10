import type { MatchableReport } from "../../src/lib/agents/intelligence";
import type { MatchWeights } from "../../src/lib/agents/types";

/** Builds a matchable report with neutral defaults; override only what a test cares about. */
export function makeReport(overrides: Partial<MatchableReport> = {}): MatchableReport {
  return {
    id: "report-1",
    title: "Black Sony headphones",
    category: "Electronics",
    description: "Over-ear noise cancelling headphones in a grey zip case",
    brand: "Sony",
    model: "WH-1000XM5",
    color: "Black",
    distinctiveText: "Scratch on left ear cup",
    date: new Date("2026-12-08T10:00:00Z"),
    latitude: 42.3601,
    longitude: -71.0942,
    campusLocationId: "loc-lib",
    campusLocationName: "Central Science Library",
    images: [],
    attributes: [],
    ...overrides,
  };
}

/** Match weights that score a single factor and ignore every other factor. */
export function onlyWeight(factor: keyof MatchWeights): MatchWeights {
  return {
    image: 0,
    category: 0,
    colorBrand: 0,
    description: 0,
    time: 0,
    location: 0,
    distinctive: 0,
    [factor]: 100,
  };
}
