export interface MatchWeights {
  image: number; // default 30
  category: number; // default 15
  colorBrand: number; // default 15
  description: number; // default 15
  time: number; // default 10
  location: number; // default 10
  distinctive: number; // default 5
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  image: 30,
  category: 15,
  colorBrand: 15,
  description: 15,
  time: 10,
  location: 10,
  distinctive: 5,
};

export interface IntakeAnalysisResult {
  suggestedCategory: string;
  extractedKeywords: string[];
  extractedAttributes: Array<{ key: string; value: string; isPrivate?: boolean }>;
  missingFields: string[];
  descriptionSuggestion: string | null;
  completenessScore: number;
  summary: string;
}

export interface ImageAnalysisResult {
  aiCategory: string;
  aiColor: string;
  aiBrand: string;
  aiTags: string[];
  aiSummary: string;
  visualVector: number[];
}

export interface MatchScoreBreakdown {
  overallScore: number;
  confidenceLabel: "STRONG" | "POSSIBLE" | "WEAK";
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
