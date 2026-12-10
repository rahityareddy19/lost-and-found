import type { MatchWeights } from "@/lib/agents/types";
import {
  CONFIDENCE_LABEL,
  MATCH_STATUS,
  type ConfidenceLabel,
  type MatchStatus,
} from "@/lib/constants";
import type { MatchAction, MatchScoresDto } from "@/types/api";

/**
 * The seven explainable matching factors: the weight key used by the tuning
 * API, the per-match score field, and human-readable labels.
 */
export const MATCH_FACTORS = [
  {
    key: "image",
    scoreKey: "imageScore",
    label: "Image Similarity",
    shortLabel: "Image Similarity",
  },
  {
    key: "category",
    scoreKey: "categoryScore",
    label: "Category Match",
    shortLabel: "Category Match",
  },
  {
    key: "colorBrand",
    scoreKey: "colorBrandScore",
    label: "Color / Brand / Model",
    shortLabel: "Color & Brand",
  },
  {
    key: "description",
    scoreKey: "descriptionScore",
    label: "Description Similarity",
    shortLabel: "Description",
  },
  { key: "time", scoreKey: "timeScore", label: "Time Proximity", shortLabel: "Time Proximity" },
  {
    key: "location",
    scoreKey: "locationScore",
    label: "Location Proximity",
    shortLabel: "Location Distance",
  },
  {
    key: "distinctive",
    scoreKey: "distinctiveScore",
    label: "Distinctive Attributes",
    shortLabel: "Distinctive Traits",
  },
] as const satisfies ReadonlyArray<{
  key: keyof MatchWeights;
  scoreKey: keyof MatchScoresDto;
  label: string;
  shortLabel: string;
}>;

/** Slider bounds for weight tuning (the API accepts 0–100; 50 keeps the UI usable). */
export const WEIGHT_MIN = 0;
export const WEIGHT_MAX = 50;

export const CONFIDENCE_TEXT: Record<ConfidenceLabel, string> = {
  [CONFIDENCE_LABEL.STRONG]: "Strong Match",
  [CONFIDENCE_LABEL.POSSIBLE]: "Possible Match",
  [CONFIDENCE_LABEL.WEAK]: "Weak Match",
};

/** Score pill styling (`gradient-brand` keeps white text >= 5.1:1). */
export const SCORE_PILL_CLASS =
  "rounded-full gradient-brand px-2.5 py-0.5 text-xs font-bold text-white shadow";

export const ACTION_SUCCESS_TITLE: Partial<Record<MatchAction, string>> = {
  CONFIRM: "Match confirmed",
  REJECT: "Match rejected",
};

/** Matches that can no longer be confirmed, rejected or verified. */
export function isMatchClosed(status: MatchStatus): boolean {
  return status === MATCH_STATUS.REJECTED || status === MATCH_STATUS.RECOVERED;
}

export type MatchScope = "mine" | "all";

export const MATCH_SCOPES: ReadonlyArray<{ id: MatchScope; label: string }> = [
  { id: "mine", label: "My Matches" },
  { id: "all", label: "All Campus" },
];
