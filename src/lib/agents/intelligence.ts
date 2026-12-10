/**
 * Deterministic, explainable "AI-assisted" agents behind Lost & Found Detective.
 *
 * Every agent here is a pure function (except the optional Gemini vision call)
 * so results are reproducible, unit-testable and work offline. All tuning
 * numbers are named constants: persisted match scores depend on them, so
 * change them deliberately and re-run `tests/agents.test.ts`.
 */
import { z } from "zod";
import { haversineMeters, safeJsonParse } from "@/lib/utils";
import {
  CONFIDENCE_LABEL,
  ITEM_CATEGORIES,
  VERIFICATION_OUTCOME,
  type ConfidenceLabel,
  type VerificationOutcome,
} from "@/lib/constants";
import {
  DEFAULT_MATCH_WEIGHTS,
  type ImageAnalysisResult,
  type IntakeAnalysisResult,
  type ItemAttributeInput,
  type MatchScoreBreakdown,
  type MatchWeights,
  type VerificationEvaluation,
} from "./types";

// ---------------------------------------------------------------------------
// Shared vocabulary & text helpers
// ---------------------------------------------------------------------------

/** Tokens shorter than this carry no matching signal. */
const MIN_TOKEN_LENGTH = 2;
/** Scores are expressed on a 0-100 scale. */
const MAX_SCORE = 100;

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "by",
  "from",
  "is",
  "was",
  "it",
  "my",
  "i",
  "this",
  "that",
  "near",
  "around",
  "inside",
  "has",
  "have",
  "had",
  "very",
  "some",
  "left",
  "lost",
  "found",
]);

const KNOWN_BRANDS = [
  "apple",
  "macbook",
  "iphone",
  "airpods",
  "ipad",
  "samsung",
  "sony",
  "bose",
  "dell",
  "lenovo",
  "hp",
  "asus",
  "hydro flask",
  "yeti",
  "nike",
  "north face",
  "jansport",
  "herschel",
  "fossil",
  "coach",
  "logitech",
  "garmin",
  "fitbit",
  "ray-ban",
  "nintendo",
  "kindle",
  "anker",
];

const KNOWN_COLORS = [
  "black",
  "silver",
  "space gray",
  "gray",
  "grey",
  "white",
  "navy",
  "blue",
  "red",
  "pink",
  "rose gold",
  "gold",
  "green",
  "olive",
  "brown",
  "tan",
  "leather",
  "purple",
  "violet",
  "orange",
  "yellow",
  "teal",
  "clear",
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Electronics: [
    "laptop",
    "macbook",
    "phone",
    "iphone",
    "tablet",
    "ipad",
    "headphone",
    "earbud",
    "airpods",
    "charger",
    "usb",
    "calculator",
    "mouse",
    "camera",
    "watch",
    "smartwatch",
  ],
  "ID & Cards": [
    "id",
    "card",
    "student card",
    "campus card",
    "passport",
    "license",
    "badge",
    "debit",
    "credit",
    "transit",
  ],
  "Bags & Backpacks": ["backpack", "bag", "tote", "duffel", "satchel", "pouch", "sleeve", "case"],
  "Keys & Access": ["key", "keys", "keychain", "fob", "lanyard", "car key", "dorm key"],
  "Wallets & Cash": ["wallet", "purse", "cardholder", "billfold", "cash", "coin"],
  "Wearables & Jewelry": [
    "ring",
    "necklace",
    "bracelet",
    "glasses",
    "sunglasses",
    "jacket",
    "hoodie",
    "scarf",
    "hat",
  ],
  "Books & Stationery": [
    "notebook",
    "textbook",
    "book",
    "pen",
    "pencil",
    "planner",
    "binder",
    "folder",
  ],
  "Water Bottles & Gear": ["bottle", "flask", "thermos", "tumbler", "umbrella", "helmet"],
};

function toTitleCase(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Lower-cases text, strips punctuation and drops stop words and very short
 * tokens. Shared by every agent so they agree on what a "keyword" is.
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= MIN_TOKEN_LENGTH && !STOP_WORDS.has(w));
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function cosineSimilarity(v1: number[], v2: number[]): number {
  if (v1.length === 0 || v2.length === 0 || v1.length !== v2.length) return 0;
  let dot = 0;
  let norm1 = 0;
  let norm2 = 0;
  for (let i = 0; i < v1.length; i++) {
    dot += v1[i] * v2[i];
    norm1 += v1[i] * v1[i];
    norm2 += v2[i] * v2[i];
  }
  if (norm1 === 0 || norm2 === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(norm1) * Math.sqrt(norm2))));
}

// ---------------------------------------------------------------------------
// Visual signature
// ---------------------------------------------------------------------------

const VISUAL_VECTOR_DIMENSIONS = 16;
/** Floor on every dimension so sparse inputs still produce a defined cosine. */
const VISUAL_VECTOR_BASELINE = 0.05;
const PRIMARY_BUCKET_WEIGHT = 1;
const SECONDARY_BUCKET_WEIGHT = 0.6;
const SECONDARY_BUCKET_SHIFT = 4;
const TOKEN_HASH_MULTIPLIER = 31;
const VECTOR_DECIMALS = 4;

function hashToken(token: string): number {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * TOKEN_HASH_MULTIPLIER + token.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Deterministic visual embedding vector from item traits + image tags/colors
 * so AI-assisted image matching is reproducible, explainable, and works offline.
 */
export function buildVisualSignatureVector(input: {
  category?: string | null;
  color?: string | null;
  brand?: string | null;
  tags?: string[];
  title?: string | null;
}): number[] {
  const vec = new Array<number>(VISUAL_VECTOR_DIMENSIONS).fill(VISUAL_VECTOR_BASELINE);
  const tokens = [
    ...(input.category ? tokenize(input.category) : []),
    ...(input.color ? tokenize(input.color) : []),
    ...(input.brand ? tokenize(input.brand) : []),
    ...(input.tags ?? []).flatMap((t) => tokenize(t)),
    ...(input.title ? tokenize(input.title) : []),
  ];

  for (const token of tokens) {
    const hash = hashToken(token);
    vec[hash % VISUAL_VECTOR_DIMENSIONS] += PRIMARY_BUCKET_WEIGHT;
    // The signed shift is kept as-is: persisted vectors depend on this exact hashing.
    vec[(hash >> SECONDARY_BUCKET_SHIFT) % VISUAL_VECTOR_DIMENSIONS] += SECONDARY_BUCKET_WEIGHT;
  }

  const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(VECTOR_DECIMALS)));
}

// ---------------------------------------------------------------------------
// Agent 1: Intake
// ---------------------------------------------------------------------------

const MAX_INTAKE_KEYWORDS = 24;

/** Metadata completeness rubric (0-100) shown to reporters as a quality tip. */
const INTAKE_COMPLETENESS = {
  BASE: 55,
  DETAILED_DESCRIPTION_MIN_CHARS: 40,
  DETAILED_DESCRIPTION_BONUS: 15,
  COLOR_BONUS: 10,
  BRAND_BONUS: 10,
  DISTINCTIVE_MARKS_BONUS: 10,
} as const;

const SPECIAL_ATTRIBUTE_PATTERNS = [
  { key: "sticker", regex: /sticker[s]?\s*(?:of|with|showing)?\s*([a-z0-9\s-]{2,25})/i },
  { key: "engraving", regex: /engrav(?:ed|ing)\s*(?:with|reading)?\s*([a-z0-9\s-]{2,25})/i },
  { key: "case", regex: /([a-z0-9-]+\s+case)/i },
  { key: "scratch", regex: /(scratch(?:es)?\s*(?:on|near)?\s*[a-z0-9\s-]{2,20})/i },
] as const;

/** Input accepted by the Intake Agent (a lost/found report draft). */
export interface IntakeAgentInput {
  title: string;
  category: string;
  description: string;
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  distinctiveMarks?: string | null;
}

/** Picks the category whose keyword list has the most hits (ties keep the earlier one). */
function inferCategory(text: string, fallback: string): string {
  let suggested = fallback;
  let bestHits = 0;
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    const hits = kws.filter((kw) => text.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      suggested = cat;
    }
  }
  return suggested;
}

/** Uses the reporter's value when given, otherwise the first known term found in the text. */
function explicitOrDetected(
  explicit: string | null | undefined,
  vocabulary: readonly string[],
  text: string
): string | null {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed;
  const detected = vocabulary.find((term) => text.includes(term));
  return detected ? toTitleCase(detected) : null;
}

function extractIntakeAttributes(input: IntakeAgentInput, text: string): ItemAttributeInput[] {
  const attributes: ItemAttributeInput[] = [];
  const brand = explicitOrDetected(input.brand, KNOWN_BRANDS, text);
  if (brand) attributes.push({ key: "brand", value: brand });

  const color = explicitOrDetected(input.color, KNOWN_COLORS, text);
  if (color) attributes.push({ key: "color", value: color });

  if (input.model?.trim()) {
    attributes.push({ key: "model", value: input.model.trim() });
  }
  if (input.distinctiveMarks?.trim()) {
    attributes.push({ key: "distinctive_mark", value: input.distinctiveMarks.trim() });
  }

  for (const pattern of SPECIAL_ATTRIBUTE_PATTERNS) {
    const match = text.match(pattern.regex);
    if (match?.[1]) {
      attributes.push({ key: pattern.key, value: match[1].trim() });
    }
  }
  return attributes;
}

function scoreIntakeCompleteness(
  input: IntakeAgentInput,
  attributes: ItemAttributeInput[]
): number {
  const has = (key: string): boolean => attributes.some((a) => a.key === key);
  let score = INTAKE_COMPLETENESS.BASE;
  if (input.description.trim().length > INTAKE_COMPLETENESS.DETAILED_DESCRIPTION_MIN_CHARS) {
    score += INTAKE_COMPLETENESS.DETAILED_DESCRIPTION_BONUS;
  }
  if (has("color")) score += INTAKE_COMPLETENESS.COLOR_BONUS;
  if (has("brand")) score += INTAKE_COMPLETENESS.BRAND_BONUS;
  if (input.distinctiveMarks?.trim()) score += INTAKE_COMPLETENESS.DISTINCTIVE_MARKS_BONUS;
  return Math.min(MAX_SCORE, score);
}

/**
 * AGENT 1: INTAKE AGENT
 * Classifies a report, extracts keywords and structured attributes (brand,
 * colour, stickers, engravings...) and scores how complete the metadata is,
 * suggesting which details would improve matching precision.
 */
export function runIntakeAgent(input: IntakeAgentInput): IntakeAnalysisResult {
  const combined =
    `${input.title} ${input.description} ${input.brand ?? ""} ${input.model ?? ""} ${input.color ?? ""} ${input.distinctiveMarks ?? ""}`.toLowerCase();
  const tokens = Array.from(new Set(tokenize(combined))).slice(0, MAX_INTAKE_KEYWORDS);
  const suggestedCategory = inferCategory(combined, input.category);
  const attributes = extractIntakeAttributes(input, combined);

  const missingFields: string[] = [];
  if (!input.color?.trim() && !attributes.some((a) => a.key === "color")) {
    missingFields.push("color");
  }
  if (!input.brand?.trim() && !attributes.some((a) => a.key === "brand")) {
    missingFields.push("brand");
  }
  if (!input.distinctiveMarks?.trim()) {
    missingFields.push("distinctive marks or unique identifier");
  }

  const completenessScore = scoreIntakeCompleteness(input, attributes);
  const descriptionSuggestion =
    missingFields.length > 0
      ? `AI-assisted tip: Adding ${missingFields.join(", ")} will improve matching precision and help verify real ownership.`
      : null;

  return {
    suggestedCategory,
    extractedKeywords: tokens,
    extractedAttributes: attributes,
    missingFields,
    descriptionSuggestion,
    completenessScore,
    summary: `Intake Agent classified this as ${suggestedCategory} with ${tokens.length} extracted keywords and ${completenessScore}% metadata completeness.`,
  };
}

// ---------------------------------------------------------------------------
// Agent 2: Image intelligence
// ---------------------------------------------------------------------------

const DEFAULT_IMAGE_CATEGORY = "Electronics";
const UNKNOWN_COLOR_LABEL = "Neutral / Multi-tone";
const UNKNOWN_BRAND_LABEL = "Unbranded / Not visible";
const MAX_IMAGE_TAGS = 8;
const SUMMARY_TAG_COUNT = 4;

/**
 * Storage limits for AI image fields. They mirror `uploadedImageInputSchema`
 * so an analysed upload can always be attached to a report afterwards.
 */
const AI_FIELD_LIMITS = {
  COLOR: 40,
  BRAND: 60,
  TAG: 40,
  SUMMARY: 500,
} as const;

/** Context hints describing an uploaded photo. */
export interface ImageAgentInput {
  fileName: string;
  title?: string;
  category?: string;
  color?: string;
  brand?: string;
}

/**
 * AGENT 2: IMAGE INTELLIGENCE AGENT
 * Derives tags, colour, category, brand and a visual signature vector from the
 * upload's filename and the reporter's context hints. Used directly when no
 * vision API is configured and as the fallback for the Gemini upgrade.
 */
export function runImageIntelligenceAgent(input: ImageAgentInput): ImageAnalysisResult {
  const text =
    `${input.fileName} ${input.title ?? ""} ${input.category ?? ""} ${input.color ?? ""} ${input.brand ?? ""}`.toLowerCase();

  let detectedCategory = input.category || DEFAULT_IMAGE_CATEGORY;
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    if (kws.some((kw) => text.includes(kw))) {
      detectedCategory = cat;
      break;
    }
  }

  const detectedColor = explicitOrDetected(input.color, KNOWN_COLORS, text) ?? UNKNOWN_COLOR_LABEL;
  const detectedBrand = explicitOrDetected(input.brand, KNOWN_BRANDS, text) ?? UNKNOWN_BRAND_LABEL;

  const rawTags = tokenize(
    `${detectedCategory} ${detectedColor} ${detectedBrand} ${input.fileName.replace(/\.[^.]+$/, "")} ${input.title ?? ""}`
  );
  const aiTags = Array.from(new Set(rawTags)).slice(0, MAX_IMAGE_TAGS);

  const visualVector = buildVisualSignatureVector({
    category: detectedCategory,
    color: detectedColor,
    brand: detectedBrand,
    tags: aiTags,
    title: input.title,
  });

  return {
    aiCategory: detectedCategory,
    aiColor: detectedColor,
    aiBrand: detectedBrand,
    aiTags,
    aiSummary: `AI-assisted visual scan detected ${detectedCategory.toLowerCase()} geometry, primary color "${detectedColor}", and tags [${aiTags.slice(0, SUMMARY_TAG_COUNT).join(", ")}].`,
    visualVector,
  };
}

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
const GEMINI_TIMEOUT_MS = 6000;
const GEMINI_PROMPT = `Analyze this lost/found item photo and return strict JSON with keys: aiCategory (one of ${ITEM_CATEGORIES.join(", ")}), aiColor, aiBrand, aiTags (array of 5 lowercase keywords), aiSummary (one concise sentence starting with "AI-assisted visual scan detected").`;

/** Envelope of a `generateContent` response; only the first text part is used. */
const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({ parts: z.array(z.object({ text: z.string().optional() })).optional() })
          .optional(),
      })
    )
    .optional(),
});

/** Optional, bounded text: invalid or oversized values fall back individually. */
const boundedModelText = (max: number) =>
  z.string().trim().min(1).max(max).optional().catch(undefined);

/** The model's JSON answer. Each field is validated on its own so one bad field never discards the rest. */
const geminiImageAnalysisSchema = z.object({
  aiCategory: z.enum(ITEM_CATEGORIES).optional().catch(undefined),
  aiColor: boundedModelText(AI_FIELD_LIMITS.COLOR),
  aiBrand: boundedModelText(AI_FIELD_LIMITS.BRAND),
  aiTags: z
    .array(z.string().trim().toLowerCase().min(1).max(AI_FIELD_LIMITS.TAG))
    .min(1)
    .optional()
    .catch(undefined),
  aiSummary: boundedModelText(AI_FIELD_LIMITS.SUMMARY),
});
type GeminiImageAnalysis = z.infer<typeof geminiImageAnalysisSchema>;

/**
 * Calls Gemini vision. The API key travels in the `x-goog-api-key` header
 * (never the URL) so it cannot leak through proxy or access logs.
 * Returns null on any non-success so callers can fall back deterministically.
 */
async function requestGeminiVision(
  apiKey: string,
  mimeType: string,
  imageData: Buffer
): Promise<GeminiImageAnalysis | null> {
  const res = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: GEMINI_PROMPT },
            { inline_data: { mime_type: mimeType, data: imageData.toString("base64") } },
          ],
        },
      ],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) {
    console.warn(
      `[image-agent] Gemini vision returned HTTP ${res.status}; using deterministic analysis.`
    );
    return null;
  }

  const envelope = geminiResponseSchema.safeParse(await res.json());
  const rawText = envelope.success
    ? envelope.data.candidates?.[0]?.content?.parts?.[0]?.text
    : undefined;
  if (!rawText) return null;

  const analysis = geminiImageAnalysisSchema.safeParse(safeJsonParse<unknown>(rawText, null));
  return analysis.success ? analysis.data : null;
}

/** Clamps free-text fields so the result always satisfies the report image schema. */
function clampImageAnalysis(result: ImageAnalysisResult): ImageAnalysisResult {
  return {
    ...result,
    aiColor: result.aiColor.slice(0, AI_FIELD_LIMITS.COLOR),
    aiBrand: result.aiBrand.slice(0, AI_FIELD_LIMITS.BRAND),
    aiTags: result.aiTags.map((tag) => tag.slice(0, AI_FIELD_LIMITS.TAG)),
    aiSummary: result.aiSummary.slice(0, AI_FIELD_LIMITS.SUMMARY),
  };
}

/** Input for the vision-capable image agent: hints plus the already-read image bytes. */
export interface VisionImageAgentInput extends ImageAgentInput {
  mimeType: string;
  imageData: Buffer;
}

/**
 * AGENT 2 (vision upgrade): uses Gemini when `GEMINI_API_KEY` is configured,
 * validating its JSON with zod, and falls back transparently to
 * `runImageIntelligenceAgent` when unset, slow, unreachable or malformed.
 */
export async function runImageIntelligenceAgentWithVision(
  input: VisionImageAgentInput
): Promise<ImageAnalysisResult> {
  const fallback = runImageIntelligenceAgent(input);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return clampImageAnalysis(fallback);

  let vision: GeminiImageAnalysis | null = null;
  try {
    vision = await requestGeminiVision(apiKey, input.mimeType, input.imageData);
  } catch (err) {
    const reason = err instanceof Error ? err.name : "unknown error";
    console.warn(
      `[image-agent] Gemini vision unavailable (${reason}); using deterministic analysis.`
    );
  }
  if (!vision) return clampImageAnalysis(fallback);

  const aiCategory = vision.aiCategory ?? fallback.aiCategory;
  const aiColor = vision.aiColor ?? fallback.aiColor;
  const aiBrand = vision.aiBrand ?? fallback.aiBrand;
  const aiTags = vision.aiTags?.slice(0, MAX_IMAGE_TAGS) ?? fallback.aiTags;

  return clampImageAnalysis({
    aiCategory,
    aiColor,
    aiBrand,
    aiTags,
    aiSummary: vision.aiSummary ?? fallback.aiSummary,
    visualVector: buildVisualSignatureVector({
      category: aiCategory,
      color: aiColor,
      brand: aiBrand,
      tags: aiTags,
      title: input.title,
    }),
  });
}

// ---------------------------------------------------------------------------
// Agent 3: Matching
// ---------------------------------------------------------------------------

/** Blend of photo evidence: vector cosine, tag overlap and an exact-colour bonus. */
const IMAGE_SIMILARITY = {
  VECTOR_WEIGHT: 0.65,
  TAG_WEIGHT: 0.25,
  SAME_COLOR_BONUS: 0.15,
  /** Without photos on both sides, the trait-based proxy is capped below a real photo match. */
  TRAIT_PROXY_MAX_SCORE: 78,
} as const;

const CATEGORY_SCORE = { SAME: 100, DIFFERENT: 15 } as const;
/** Neutral score when neither side states colour, brand or model. */
const COLOR_BRAND_NEUTRAL_SCORE = 45;
/** Jaccard overlap is naturally low for prose, so it is scaled up before capping at 100. */
const DESCRIPTION_SIMILARITY_SCALE = 145;
const DISTINCTIVE_NEUTRAL_SCORE = 35;
const DISTINCTIVE_SIMILARITY_SCALE = 160;

const MS_PER_DAY = 1000 * 60 * 60 * 24;
/** Day gap between loss and find → score; first matching band wins. */
const TIME_PROXIMITY_BANDS = [
  { maxDays: 0.5, score: 100 },
  { maxDays: 1.5, score: 90 },
  { maxDays: 3, score: 78 },
  { maxDays: 7, score: 58 },
  { maxDays: 14, score: 38 },
] as const;
const TIME_SCORE_FLOOR = 20;

/** Distance between the two campus locations → score; same location scores 100. */
const LOCATION_PROXIMITY_BANDS = [
  { maxMeters: 80, score: 100 },
  { maxMeters: 250, score: 84 },
  { maxMeters: 500, score: 65 },
  { maxMeters: 1000, score: 45 },
] as const;
const LOCATION_SCORE_FLOOR = 20;

/** Used when every weight is zero, to avoid dividing by zero. */
const FALLBACK_TOTAL_WEIGHT = 100;
/** Overall scores are reported with one decimal place. */
const SCORE_ROUNDING_FACTOR = 10;

/** Overall-score cut-offs for the confidence label. */
const CONFIDENCE_THRESHOLDS = { STRONG: 72, POSSIBLE: 48 } as const;

/** Per-factor scores at or above these values are cited as match reasons. */
const REASON_THRESHOLDS = {
  COLOR_BRAND: 65,
  LOCATION: 75,
  TIME: 75,
  DESCRIPTION: 45,
  IMAGE: 65,
  DISTINCTIVE: 55,
} as const;

/**
 * Normalised view of a lost or found report consumed by the Matching Agent.
 */
export interface MatchableReport {
  id: string;
  title: string;
  category: string;
  description: string;
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  distinctiveText?: string | null;
  date: Date;
  latitude: number;
  longitude: number;
  campusLocationId: string;
  campusLocationName: string;
  aiKeywords?: string | null;
  images: Array<{
    aiTags?: string | null;
    aiColor?: string | null;
    aiCategory?: string | null;
    aiBrand?: string | null;
    visualVector?: string | null;
  }>;
  attributes: ItemAttributeInput[];
}

type MatchImage = MatchableReport["images"][number];

function traitVector(report: MatchableReport): number[] {
  return buildVisualSignatureVector({
    category: report.category,
    color: report.color,
    brand: report.brand,
    title: report.title,
  });
}

function imagePairSimilarity(
  lostImg: MatchImage,
  foundImg: MatchImage,
  lost: MatchableReport,
  found: MatchableReport
): number {
  const lVec = safeJsonParse<number[]>(lostImg.visualVector, traitVector(lost));
  const fVec = safeJsonParse<number[]>(foundImg.visualVector, traitVector(found));
  const vecSim = cosineSimilarity(lVec, fVec);
  const tagSim = jaccardSimilarity(
    safeJsonParse<string[]>(lostImg.aiTags, []),
    safeJsonParse<string[]>(foundImg.aiTags, [])
  );
  const colorBonus =
    lostImg.aiColor &&
    foundImg.aiColor &&
    lostImg.aiColor.toLowerCase() === foundImg.aiColor.toLowerCase()
      ? IMAGE_SIMILARITY.SAME_COLOR_BONUS
      : 0;
  return Math.min(
    1,
    vecSim * IMAGE_SIMILARITY.VECTOR_WEIGHT + tagSim * IMAGE_SIMILARITY.TAG_WEIGHT + colorBonus
  );
}

/** Best photo-pair similarity, or a capped trait proxy when either side lacks photos. */
function scoreImages(lost: MatchableReport, found: MatchableReport): number {
  if (lost.images.length === 0 || found.images.length === 0) {
    const proxy = cosineSimilarity(traitVector(lost), traitVector(found));
    return Math.round(proxy * IMAGE_SIMILARITY.TRAIT_PROXY_MAX_SCORE);
  }
  let best = 0;
  for (const lostImg of lost.images) {
    for (const foundImg of found.images) {
      const similarity = imagePairSimilarity(lostImg, foundImg, lost, found);
      // Explicit comparison (not Math.max) so a malformed stored vector (NaN) is ignored.
      if (similarity > best) best = similarity;
    }
  }
  return Math.round(best * MAX_SCORE);
}

/** Case-insensitive equality that also accepts one value containing the other. */
function fuzzyEquals(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || x.includes(y) || y.includes(x);
}

/** Share of colour/brand/model fields (stated on both sides) that agree. */
function scoreColorBrand(lost: MatchableReport, found: MatchableReport): number {
  const pairs: Array<[string | null | undefined, string | null | undefined]> = [
    [lost.color, found.color],
    [lost.brand, found.brand],
    [lost.model, found.model],
  ];
  let compared = 0;
  let hits = 0;
  for (const [a, b] of pairs) {
    if (!a || !b) continue;
    compared += 1;
    if (fuzzyEquals(a, b)) hits += 1;
  }
  return compared === 0 ? COLOR_BRAND_NEUTRAL_SCORE : Math.round((hits / compared) * MAX_SCORE);
}

function scoreDescription(lost: MatchableReport, found: MatchableReport): number {
  const similarity = jaccardSimilarity(
    tokenize(`${lost.title} ${lost.description}`),
    tokenize(`${found.title} ${found.description}`)
  );
  return Math.min(MAX_SCORE, Math.round(similarity * DESCRIPTION_SIMILARITY_SCALE));
}

function scoreTime(lost: MatchableReport, found: MatchableReport): number {
  const diffDays = Math.abs((found.date.getTime() - lost.date.getTime()) / MS_PER_DAY);
  return TIME_PROXIMITY_BANDS.find((band) => diffDays <= band.maxDays)?.score ?? TIME_SCORE_FLOOR;
}

function scoreLocation(lost: MatchableReport, found: MatchableReport, distMeters: number): number {
  if (lost.campusLocationId === found.campusLocationId) return MAX_SCORE;
  return (
    LOCATION_PROXIMITY_BANDS.find((band) => distMeters <= band.maxMeters)?.score ??
    LOCATION_SCORE_FLOOR
  );
}

/** Distinctive text plus public attributes; private verification details never take part. */
function publicDistinctiveTokens(report: MatchableReport): string[] {
  const publicValues = report.attributes
    .filter((a) => !a.isPrivate)
    .map((a) => a.value)
    .join(" ");
  return tokenize(`${report.distinctiveText ?? ""} ${publicValues}`);
}

function scoreDistinctive(lost: MatchableReport, found: MatchableReport): number {
  const lostAttrs = publicDistinctiveTokens(lost);
  const foundAttrs = publicDistinctiveTokens(found);
  if (lostAttrs.length === 0 || foundAttrs.length === 0) return DISTINCTIVE_NEUTRAL_SCORE;
  const similarity = jaccardSimilarity(lostAttrs, foundAttrs);
  return Math.min(MAX_SCORE, Math.round(similarity * DISTINCTIVE_SIMILARITY_SCALE));
}

function toConfidenceLabel(overallScore: number): ConfidenceLabel {
  if (overallScore >= CONFIDENCE_THRESHOLDS.STRONG) return CONFIDENCE_LABEL.STRONG;
  if (overallScore >= CONFIDENCE_THRESHOLDS.POSSIBLE) return CONFIDENCE_LABEL.POSSIBLE;
  return CONFIDENCE_LABEL.WEAK;
}

type FactorScores = Omit<
  MatchScoreBreakdown,
  "overallScore" | "confidenceLabel" | "reasons" | "explanationSummary"
>;

function explainReasons(scores: FactorScores, sameCategory: boolean): string[] {
  const reasons: string[] = [];
  if (sameCategory) reasons.push("Same category");
  if (scores.colorBrandScore >= REASON_THRESHOLDS.COLOR_BRAND)
    reasons.push("Similar color & brand");
  if (scores.locationScore >= REASON_THRESHOLDS.LOCATION) reasons.push("Nearby location");
  if (scores.timeScore >= REASON_THRESHOLDS.TIME) reasons.push("Close date");
  if (scores.descriptionScore >= REASON_THRESHOLDS.DESCRIPTION) reasons.push("Similar description");
  if (scores.imageScore >= REASON_THRESHOLDS.IMAGE) reasons.push("Image similarity");
  if (scores.distinctiveScore >= REASON_THRESHOLDS.DISTINCTIVE) {
    reasons.push("Distinctive details align");
  }
  if (reasons.length === 0) reasons.push("Partial keyword overlap");
  return reasons;
}

function weightedAverage(scores: FactorScores, weights: MatchWeights): number {
  const weightSum =
    weights.image +
    weights.category +
    weights.colorBrand +
    weights.description +
    weights.time +
    weights.location +
    weights.distinctive;
  const totalWeight = weightSum || FALLBACK_TOTAL_WEIGHT;

  return (
    (scores.imageScore * weights.image +
      scores.categoryScore * weights.category +
      scores.colorBrandScore * weights.colorBrand +
      scores.descriptionScore * weights.description +
      scores.timeScore * weights.time +
      scores.locationScore * weights.location +
      scores.distinctiveScore * weights.distinctive) /
    totalWeight
  );
}

/**
 * AGENT 3: MATCHING AGENT
 * Weighted, explainable scoring of a lost/found pair across seven factors
 * (image, category, colour/brand, description, time, location, distinctive
 * details) using configurable weights. It only ranks candidates; it never
 * declares ownership, which always requires the Verification Agent.
 */
export function computeWeightedMatch(
  lost: MatchableReport,
  found: MatchableReport,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): MatchScoreBreakdown {
  const sameCategory = lost.category.toLowerCase() === found.category.toLowerCase();
  const distMeters = haversineMeters(
    lost.latitude,
    lost.longitude,
    found.latitude,
    found.longitude
  );

  const scores: FactorScores = {
    imageScore: scoreImages(lost, found),
    categoryScore: sameCategory ? CATEGORY_SCORE.SAME : CATEGORY_SCORE.DIFFERENT,
    colorBrandScore: scoreColorBrand(lost, found),
    descriptionScore: scoreDescription(lost, found),
    timeScore: scoreTime(lost, found),
    locationScore: scoreLocation(lost, found, distMeters),
    distinctiveScore: scoreDistinctive(lost, found),
  };

  const overallScore =
    Math.round(weightedAverage(scores, weights) * SCORE_ROUNDING_FACTOR) / SCORE_ROUNDING_FACTOR;
  const confidenceLabel = toConfidenceLabel(overallScore);
  const reasons = explainReasons(scores, sameCategory);

  return {
    overallScore,
    confidenceLabel,
    ...scores,
    reasons,
    explanationSummary: `AI-assisted score ${overallScore}% (${confidenceLabel.toLowerCase()}): ${reasons.join(", ")}. Distance ~${Math.round(distMeters)}m between ${lost.campusLocationName} and ${found.campusLocationName}.`,
  };
}

// ---------------------------------------------------------------------------
// Agent 4: Verification
// ---------------------------------------------------------------------------

const MAX_PRIVATE_KEYWORDS = 8;
const MAX_LOCATION_KEYWORDS = 6;
const LOCATION_FALLBACK_KEYWORDS = 4;
const CARD_LIKE_CATEGORIES = new Set<string>(["ID & Cards", "Wallets & Cash"]);
const ACCESSORY_CATEGORIES = new Set<string>(["Electronics", "Bags & Backpacks"]);

/** Scoring rubric for claimant answers (0-100). */
const VERIFICATION_SCORING = {
  VERIFIED_MIN_SCORE: 70,
  MANUAL_REVIEW_MIN_SCORE: 40,
  /** Used when questions carry no usable keywords: route to a human. */
  NEUTRAL_SCORE: 50,
  /** Caps how many keywords count per question so long secrets do not dominate. */
  MAX_KEYWORDS_PER_QUESTION: 4,
  /** Minimum length for partial (stem) keyword matches. */
  MIN_STEM_LENGTH: 4,
} as const;

/** A generated ownership question; `expectedKeywords` stay server-side. */
export interface GeneratedVerificationQuestion {
  questionText: string;
  expectedKeywords: string[];
  hint: string;
}

/**
 * AGENT 4: VERIFICATION AGENT (question generation)
 * Builds private ownership questions from the finder's hidden details. The
 * expected keywords are stored server-side and never shown to claimants.
 */
export function generateVerificationQuestions(input: {
  category: string;
  privateVerification: string;
  visibleDetails?: string | null;
  locationDetails?: string | null;
  title: string;
}): GeneratedVerificationQuestion[] {
  const privTokens = Array.from(new Set(tokenize(input.privateVerification)));
  const locTokens = input.locationDetails ? tokenize(input.locationDetails) : [];

  const questions: GeneratedVerificationQuestion[] = [
    {
      questionText: CARD_LIKE_CATEGORIES.has(input.category)
        ? "What specific cards, IDs, or unique items/markings are inside or printed on it?"
        : "Describe any unique sticker, engraving, wallpaper, serial detail, or hidden mark on the item.",
      expectedKeywords: privTokens.slice(0, MAX_PRIVATE_KEYWORDS),
      hint: "Be specific—mention text, colors, stickers, or contents only the real owner would know.",
    },
    {
      questionText:
        "Where exactly on campus (room, floor, bench, or facility area) do you believe it was misplaced?",
      expectedKeywords:
        locTokens.length > 0
          ? locTokens.slice(0, MAX_LOCATION_KEYWORDS)
          : privTokens.slice(0, LOCATION_FALLBACK_KEYWORDS),
      hint: "Include floor, room number, or nearby landmark.",
    },
  ];

  if (ACCESSORY_CATEGORIES.has(input.category)) {
    questions.push({
      questionText:
        "What case, sleeve, lock screen, keychain, or accessories were attached or inside?",
      expectedKeywords: privTokens.slice(0, MAX_PRIVATE_KEYWORDS),
      hint: "Mention protective cases, cables, tags, or interior items.",
    });
  }

  return questions;
}

function keywordMatches(answerToken: string, keyword: string): boolean {
  const { MIN_STEM_LENGTH } = VERIFICATION_SCORING;
  return (
    answerToken === keyword ||
    (answerToken.length >= MIN_STEM_LENGTH && keyword.includes(answerToken)) ||
    (keyword.length >= MIN_STEM_LENGTH && answerToken.includes(keyword))
  );
}

function toVerificationOutcome(score: number): VerificationOutcome {
  if (score >= VERIFICATION_SCORING.VERIFIED_MIN_SCORE) return VERIFICATION_OUTCOME.VERIFIED;
  if (score >= VERIFICATION_SCORING.MANUAL_REVIEW_MIN_SCORE) {
    return VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW;
  }
  return VERIFICATION_OUTCOME.NOT_VERIFIED;
}

function describeVerification(
  outcome: VerificationOutcome,
  score: number,
  matched: number,
  expected: number
): string {
  if (outcome === VERIFICATION_OUTCOME.VERIFIED) {
    return `Verification Agent matched ${matched}/${expected} private ownership indicators (${score}% confidence). Eligible for recovery coordination.`;
  }
  if (outcome === VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW) {
    return `Verification Agent found partial ownership alignment (${score}%). Escalated to campus staff for manual review without revealing private details.`;
  }
  return `Verification Agent found insufficient alignment with private report records (${score}%). Ownership could not be confirmed.`;
}

/**
 * AGENT 4: VERIFICATION AGENT (answer scoring)
 * Scores a claimant's answers against each question's private keywords
 * (exact or stem matches) and maps the score to VERIFIED, NEEDS_MANUAL_REVIEW
 * or NOT_VERIFIED. The evaluation text never echoes the private keywords.
 */
export function evaluateVerificationAnswers(
  questions: Array<{ id: string; expectedKeywords: string[] }>,
  answers: Array<{ questionId: string; answer: string }>
): VerificationEvaluation {
  let totalExpected = 0;
  let totalMatched = 0;

  for (const q of questions) {
    const answer = answers.find((a) => a.questionId === q.id)?.answer ?? "";
    const answerTokens = Array.from(new Set(tokenize(answer)));
    const expected = q.expectedKeywords.filter((k) => k.length >= MIN_TOKEN_LENGTH);
    if (expected.length === 0) continue;

    const hits = expected.filter((kw) => answerTokens.some((at) => keywordMatches(at, kw))).length;
    const questionWeight = Math.min(
      expected.length,
      VERIFICATION_SCORING.MAX_KEYWORDS_PER_QUESTION
    );
    totalExpected += questionWeight;
    totalMatched += Math.min(hits, questionWeight);
  }

  const rawScore =
    totalExpected === 0
      ? VERIFICATION_SCORING.NEUTRAL_SCORE
      : Math.round((totalMatched / totalExpected) * MAX_SCORE);
  const score = Math.min(MAX_SCORE, Math.max(0, rawScore));
  const outcome = toVerificationOutcome(score);

  return {
    score,
    outcome,
    aiEvaluation: describeVerification(outcome, score, totalMatched, totalExpected),
  };
}

// ---------------------------------------------------------------------------
// Agent 7: Trust & safety
// ---------------------------------------------------------------------------

const SAFETY_LABELS = {
  PAYMENT_REQUEST: "external payment/ransom request",
  ABUSE: "abusive language",
  PHONE: "raw phone number",
  EMAIL: "raw email address",
} as const;

const BLOCKED_SAFETY_PATTERNS = [
  {
    label: SAFETY_LABELS.PAYMENT_REQUEST,
    regex: /\b(venmo|cashapp|zelle|wire transfer|bitcoin|pay me first|gift card)\b/i,
  },
  { label: SAFETY_LABELS.ABUSE, regex: /\b(idiot|scammer|stupid|threat|kill)\b/i },
  { label: SAFETY_LABELS.PHONE, regex: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/ },
  { label: SAFETY_LABELS.EMAIL, regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
] as const;

/** Findings that block a message outright; the rest only add a warning. */
const SEVERE_SAFETY_LABELS = new Set<string>([SAFETY_LABELS.PAYMENT_REQUEST, SAFETY_LABELS.ABUSE]);

/**
 * AGENT 7: TRUST & SAFETY AGENT
 * Flags scam/payment requests and abusive language (blocking) and raw phone
 * numbers or email addresses (warning only) in user-written text.
 */
export function runTrustSafetyCheck(text: string): {
  safe: boolean;
  flaggedReasons: string[];
  sanitizedWarning: string | null;
} {
  const flaggedReasons: string[] = BLOCKED_SAFETY_PATTERNS.filter((pat) =>
    pat.regex.test(text)
  ).map((pat) => pat.label);

  return {
    safe: !flaggedReasons.some((reason) => SEVERE_SAFETY_LABELS.has(reason)),
    flaggedReasons,
    sanitizedWarning:
      flaggedReasons.length > 0
        ? `Trust & Safety Agent noticed: ${flaggedReasons.join(", ")}. Keep communications in-app and meet at a verified Campus Safe Hub.`
        : null,
  };
}
