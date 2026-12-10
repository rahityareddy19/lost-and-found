import type { ConfidenceLabel, VerificationOutcome } from "@/lib/constants";

/**
 * Relative importance of each Matching Agent factor. Values are weights, not
 * percentages: the weighted score is normalised by their sum.
 */
export interface MatchWeights {
  image: number;
  category: number;
  colorBrand: number;
  description: number;
  time: number;
  location: number;
  distinctive: number;
}

/** Default factor weights (sum to 100) used unless staff tune them. */
export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  image: 30,
  category: 15,
  colorBrand: 15,
  description: 15,
  time: 10,
  location: 10,
  distinctive: 5,
};

/** Structured attribute extracted from a report (e.g. brand, sticker). */
export interface ItemAttributeInput {
  key: string;
  value: string;
  isPrivate?: boolean;
}

/** Output of the Intake Agent for a draft or submitted report. */
export interface IntakeAnalysisResult {
  suggestedCategory: string;
  extractedKeywords: string[];
  extractedAttributes: ItemAttributeInput[];
  missingFields: string[];
  descriptionSuggestion: string | null;
  completenessScore: number;
  summary: string;
}

/** Output of the Image Intelligence Agent for one uploaded photo. */
export interface ImageAnalysisResult {
  aiCategory: string;
  aiColor: string;
  aiBrand: string;
  aiTags: string[];
  aiSummary: string;
  visualVector: number[];
}

/** Explainable per-factor breakdown produced by the Matching Agent (all 0-100). */
export interface MatchScoreBreakdown {
  overallScore: number;
  confidenceLabel: ConfidenceLabel;
  imageScore: number;
  categoryScore: number;
  colorBrandScore: number;
  descriptionScore: number;
  timeScore: number;
  locationScore: number;
  distinctiveScore: number;
  reasons: string[];
  explanationSummary: string;
}

/** Result of scoring a claimant's answers against private verification keywords. */
export interface VerificationEvaluation {
  score: number;
  outcome: VerificationOutcome;
  aiEvaluation: string;
}
