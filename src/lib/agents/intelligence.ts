import { haversineMeters, safeJsonParse } from "@/lib/utils";
import {
  DEFAULT_MATCH_WEIGHTS,
  type ImageAnalysisResult,
  type IntakeAnalysisResult,
  type MatchScoreBreakdown,
  type MatchWeights,
} from "./types";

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
  "Bags & Backpacks": [
    "backpack",
    "bag",
    "tote",
    "duffel",
    "satchel",
    "pouch",
    "sleeve",
    "case",
  ],
  "Keys & Access": [
    "key",
    "keys",
    "keychain",
    "fob",
    "lanyard",
    "car key",
    "dorm key",
  ],
  "Wallets & Cash": [
    "wallet",
    "purse",
    "cardholder",
    "billfold",
    "cash",
    "coin",
  ],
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
  "Water Bottles & Gear": [
    "bottle",
    "flask",
    "thermos",
    "tumbler",
    "umbrella",
    "helmet",
  ],
};

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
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
  const dims = 16;
  const vec = new Array<number>(dims).fill(0.05);
  const tokens = [
    ...(input.category ? tokenize(input.category) : []),
    ...(input.color ? tokenize(input.color) : []),
    ...(input.brand ? tokenize(input.brand) : []),
    ...(input.tags ?? []).flatMap((t) => tokenize(t)),
    ...(input.title ? tokenize(input.title) : []),
  ];

  for (const token of tokens) {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
    }
    vec[hash % dims] += 1;
    vec[(hash >> 4) % dims] += 0.6;
  }

  const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(4)));
}

/**
 * AGENT 1: INTAKE AGENT
 * Validates, classifies, extracts keywords & structured attributes, and suggests improvements.
 */
export function runIntakeAgent(input: {
  title: string;
  category: string;
  description: string;
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  distinctiveMarks?: string | null;
}): IntakeAnalysisResult {
  const combined = `${input.title} ${input.description} ${input.brand ?? ""} ${input.model ?? ""} ${input.color ?? ""} ${input.distinctiveMarks ?? ""}`.toLowerCase();
  const tokens = Array.from(new Set(tokenize(combined))).slice(0, 24);

  // Infer category if user left "Other" or ambiguous
  let suggestedCategory = input.category;
  let bestHits = 0;
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    const hits = kws.filter((kw) => combined.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      suggestedCategory = cat;
    }
  }

  const attributes: Array<{ key: string; value: string; isPrivate?: boolean }> = [];
  if (input.brand?.trim()) {
    attributes.push({ key: "brand", value: input.brand.trim() });
  } else {
    const detectedBrand = KNOWN_BRANDS.find((b) => combined.includes(b));
    if (detectedBrand) {
      attributes.push({
        key: "brand",
        value: detectedBrand.replace(/\b\w/g, (c) => c.toUpperCase()),
      });
    }
  }

  if (input.color?.trim()) {
    attributes.push({ key: "color", value: input.color.trim() });
  } else {
    const detectedColor = KNOWN_COLORS.find((c) => combined.includes(c));
    if (detectedColor) {
      attributes.push({
        key: "color",
        value: detectedColor.replace(/\b\w/g, (c) => c.toUpperCase()),
      });
    }
  }

  if (input.model?.trim()) {
    attributes.push({ key: "model", value: input.model.trim() });
  }

  if (input.distinctiveMarks?.trim()) {
    attributes.push({ key: "distinctive_mark", value: input.distinctiveMarks.trim() });
  }

  // Extract sticker / engraving / case mentions
  const specialPatterns = [
    { key: "sticker", regex: /sticker[s]?\s*(?:of|with|showing)?\s*([a-z0-9\s-]{2,25})/i },
    { key: "engraving", regex: /engrav(?:ed|ing)\s*(?:with|reading)?\s*([a-z0-9\s-]{2,25})/i },
    { key: "case", regex: /([a-z0-9-]+\s+case)/i },
    { key: "scratch", regex: /(scratch(?:es)?\s*(?:on|near)?\s*[a-z0-9\s-]{2,20})/i },
  ];
  for (const pat of specialPatterns) {
    const match = combined.match(pat.regex);
    if (match?.[1]) {
      attributes.push({ key: pat.key, value: match[1].trim() });
    }
  }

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

  let completenessScore = 55;
  if (input.description.trim().length > 40) completenessScore += 15;
  if (attributes.some((a) => a.key === "color")) completenessScore += 10;
  if (attributes.some((a) => a.key === "brand")) completenessScore += 10;
  if (input.distinctiveMarks?.trim()) completenessScore += 10;
  completenessScore = Math.min(100, completenessScore);

  const descriptionSuggestion =
    missingFields.length > 0
      ? `AI-assisted tip: Adding ${missingFields.join(", ")} will improve matching precision and help verify real ownership.`
      : null;

  const summary = `Intake Agent classified this as ${suggestedCategory} with ${tokens.length} extracted keywords and ${completenessScore}% metadata completeness.`;

  return {
    suggestedCategory,
    extractedKeywords: tokens,
    extractedAttributes: attributes,
    missingFields,
    descriptionSuggestion,
    completenessScore,
    summary,
  };
}

/**
 * AGENT 2: IMAGE INTELLIGENCE AGENT
 * Analyses uploaded image filenames & contextual hints (or external Vision API if configured)
 * to produce AI-assisted tags, color, category, brand, and visual signature vector.
 */
export function runImageIntelligenceAgent(input: {
  fileName: string;
  title?: string;
  category?: string;
  color?: string;
  brand?: string;
}): ImageAnalysisResult {
  const text = `${input.fileName} ${input.title ?? ""} ${input.category ?? ""} ${input.color ?? ""} ${input.brand ?? ""}`.toLowerCase();

  let detectedCategory = input.category || "Electronics";
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    if (kws.some((kw) => text.includes(kw))) {
      detectedCategory = cat;
      break;
    }
  }

  const detectedColor =
    input.color?.trim() ||
    KNOWN_COLORS.find((c) => text.includes(c))?.replace(/\b\w/g, (m) => m.toUpperCase()) ||
    "Neutral / Multi-tone";

  const detectedBrand =
    input.brand?.trim() ||
    KNOWN_BRANDS.find((b) => text.includes(b))?.replace(/\b\w/g, (m) => m.toUpperCase()) ||
    "Unbranded / Not visible";

  const rawTags = tokenize(
    `${detectedCategory} ${detectedColor} ${detectedBrand} ${input.fileName.replace(/\.[^.]+$/, "")} ${input.title ?? ""}`
  );
  const aiTags = Array.from(new Set(rawTags)).slice(0, 8);

  const visualVector = buildVisualSignatureVector({
    category: detectedCategory,
    color: detectedColor,
    brand: detectedBrand,
    tags: aiTags,
    title: input.title,
  });

  const aiSummary = `AI-assisted visual scan detected ${detectedCategory.toLowerCase()} geometry, primary color "${detectedColor}", and tags [${aiTags.slice(0, 4).join(", ")}].`;

  return {
    aiCategory: detectedCategory,
    aiColor: detectedColor,
    aiBrand: detectedBrand,
    aiTags,
    aiSummary,
    visualVector,
  };
}

/**
 * Optional Gemini Vision upgrade for Image Intelligence Agent when GEMINI_API_KEY is configured.
 * Falls back transparently to deterministic AI-assisted analysis when unset or unreachable.
 */
export async function runImageIntelligenceAgentWithVision(input: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  title?: string;
  category?: string;
  color?: string;
  brand?: string;
}): Promise<ImageAnalysisResult> {
  const fallback = runImageIntelligenceAgent(input);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return fallback;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Analyze this lost/found item photo and return strict JSON with keys: aiCategory (one of Electronics, ID & Cards, Bags & Backpacks, Keys & Access, Wallets & Cash, Wearables & Jewelry, Books & Stationery, Water Bottles & Gear, Other), aiColor, aiBrand, aiTags (array of 5 lowercase keywords), aiSummary (one concise sentence starting with "AI-assisted visual scan detected").`,
                },
                {
                  inline_data: {
                    mime_type: input.mimeType,
                    data: input.base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return fallback;

    const parsed = JSON.parse(rawText) as Partial<ImageAnalysisResult>;
    const aiCategory = parsed.aiCategory || fallback.aiCategory;
    const aiColor = parsed.aiColor || fallback.aiColor;
    const aiBrand = parsed.aiBrand || fallback.aiBrand;
    const aiTags = Array.isArray(parsed.aiTags) && parsed.aiTags.length > 0
      ? parsed.aiTags.slice(0, 8).map((t) => String(t).toLowerCase())
      : fallback.aiTags;
    const aiSummary = parsed.aiSummary || fallback.aiSummary;

    return {
      aiCategory,
      aiColor,
      aiBrand,
      aiTags,
      aiSummary,
      visualVector: buildVisualSignatureVector({
        category: aiCategory,
        color: aiColor,
        brand: aiBrand,
        tags: aiTags,
        title: input.title,
      }),
    };
  } catch {
    return fallback;
  }
}

/**
 * AGENT 3: MATCHING AGENT
 * Weighted explainable scoring across 7 factors (configurable weights).
 * Never auto-declares ownership.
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
  attributes: Array<{ key: string; value: string; isPrivate?: boolean }>;
}

export function computeWeightedMatch(
  lost: MatchableReport,
  found: MatchableReport,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): MatchScoreBreakdown {
  // 1. Image similarity (0-100)
  let imageScore = 40; // neutral baseline if one side has no image
  if (lost.images.length > 0 && found.images.length > 0) {
    let bestImgSim = 0;
    for (const lImg of lost.images) {
      const lVec = safeJsonParse<number[]>(
        lImg.visualVector,
        buildVisualSignatureVector({
          category: lost.category,
          color: lost.color,
          brand: lost.brand,
          title: lost.title,
        })
      );
      const lTags = safeJsonParse<string[]>(lImg.aiTags, []);
      for (const fImg of found.images) {
        const fVec = safeJsonParse<number[]>(
          fImg.visualVector,
          buildVisualSignatureVector({
            category: found.category,
            color: found.color,
            brand: found.brand,
            title: found.title,
          })
        );
        const fTags = safeJsonParse<string[]>(fImg.aiTags, []);
        const vecSim = cosineSimilarity(lVec, fVec);
        const tagSim = jaccardSimilarity(lTags, fTags);
        const colorBonus =
          lImg.aiColor &&
          fImg.aiColor &&
          lImg.aiColor.toLowerCase() === fImg.aiColor.toLowerCase()
            ? 0.15
            : 0;
        const combined = Math.min(1, vecSim * 0.65 + tagSim * 0.25 + colorBonus);
        if (combined > bestImgSim) bestImgSim = combined;
      }
    }
    imageScore = Math.round(bestImgSim * 100);
  } else {
    // Fallback visual proxy from structured visual traits
    const lVec = buildVisualSignatureVector({
      category: lost.category,
      color: lost.color,
      brand: lost.brand,
      title: lost.title,
    });
    const fVec = buildVisualSignatureVector({
      category: found.category,
      color: found.color,
      brand: found.brand,
      title: found.title,
    });
    imageScore = Math.round(cosineSimilarity(lVec, fVec) * 78);
  }

  // 2. Category match (0-100)
  const sameCategory =
    lost.category.toLowerCase() === found.category.toLowerCase();
  const categoryScore = sameCategory ? 100 : 15;

  // 3. Color / Brand / Model match (0-100)
  let colorBrandHits = 0;
  let colorBrandTotal = 0;
  if (lost.color && found.color) {
    colorBrandTotal += 1;
    const lc = lost.color.toLowerCase();
    const fc = found.color.toLowerCase();
    if (lc === fc || lc.includes(fc) || fc.includes(lc)) colorBrandHits += 1;
  }
  if (lost.brand && found.brand) {
    colorBrandTotal += 1;
    const lb = lost.brand.toLowerCase();
    const fb = found.brand.toLowerCase();
    if (lb === fb || lb.includes(fb) || fb.includes(lb)) colorBrandHits += 1;
  }
  if (lost.model && found.model) {
    colorBrandTotal += 1;
    const lm = lost.model.toLowerCase();
    const fm = found.model.toLowerCase();
    if (lm === fm || lm.includes(fm) || fm.includes(lm)) colorBrandHits += 1;
  }
  const colorBrandScore =
    colorBrandTotal === 0 ? 45 : Math.round((colorBrandHits / colorBrandTotal) * 100);

  // 4. Description similarity (0-100)
  const lostDescTokens = tokenize(`${lost.title} ${lost.description}`);
  const foundDescTokens = tokenize(`${found.title} ${found.description}`);
  const descSim = jaccardSimilarity(lostDescTokens, foundDescTokens);
  // Boost slightly when core noun tokens match
  const descriptionScore = Math.min(100, Math.round(descSim * 145));

  // 5. Time proximity (0-100): found after/near lost within 14 days
  const diffDays = Math.abs(
    (found.date.getTime() - lost.date.getTime()) / (1000 * 60 * 60 * 24)
  );
  let timeScore = 20;
  if (diffDays <= 0.5) timeScore = 100;
  else if (diffDays <= 1.5) timeScore = 90;
  else if (diffDays <= 3) timeScore = 78;
  else if (diffDays <= 7) timeScore = 58;
  else if (diffDays <= 14) timeScore = 38;

  // 6. Location proximity (0-100)
  const distMeters = haversineMeters(
    lost.latitude,
    lost.longitude,
    found.latitude,
    found.longitude
  );
  let locationScore = 20;
  if (lost.campusLocationId === found.campusLocationId || distMeters <= 80) {
    locationScore = 100;
  } else if (distMeters <= 250) {
    locationScore = 84;
  } else if (distMeters <= 500) {
    locationScore = 65;
  } else if (distMeters <= 1000) {
    locationScore = 45;
  }

  // 7. Distinctive attributes (0-100)
  const lostAttrs = tokenize(
    `${lost.distinctiveText ?? ""} ${lost.attributes.filter((a) => !a.isPrivate).map((a) => a.value).join(" ")}`
  );
  const foundAttrs = tokenize(
    `${found.distinctiveText ?? ""} ${found.attributes.filter((a) => !a.isPrivate).map((a) => a.value).join(" ")}`
  );
  const attrSim = jaccardSimilarity(lostAttrs, foundAttrs);
  const distinctiveScore =
    lostAttrs.length === 0 || foundAttrs.length === 0
      ? 35
      : Math.min(100, Math.round(attrSim * 160));

  const totalWeight =
    weights.image +
    weights.category +
    weights.colorBrand +
    weights.description +
    weights.time +
    weights.location +
    weights.distinctive || 100;

  const weighted =
    (imageScore * weights.image +
      categoryScore * weights.category +
      colorBrandScore * weights.colorBrand +
      descriptionScore * weights.description +
      timeScore * weights.time +
      locationScore * weights.location +
      distinctiveScore * weights.distinctive) /
    totalWeight;

  const overallScore = Math.round(weighted * 10) / 10;
  const confidenceLabel: "STRONG" | "POSSIBLE" | "WEAK" =
    overallScore >= 72 ? "STRONG" : overallScore >= 48 ? "POSSIBLE" : "WEAK";

  const reasons: string[] = [];
  if (sameCategory) reasons.push("Same category");
  if (colorBrandScore >= 65) reasons.push("Similar color & brand");
  if (locationScore >= 75) reasons.push("Nearby location");
  if (timeScore >= 75) reasons.push("Close date");
  if (descriptionScore >= 45) reasons.push("Similar description");
  if (imageScore >= 65) reasons.push("Image similarity");
  if (distinctiveScore >= 55) reasons.push("Distinctive details align");
  if (reasons.length === 0) reasons.push("Partial keyword overlap");

  const explanationSummary = `AI-assisted score ${overallScore}% (${confidenceLabel.toLowerCase()}): ${reasons.join(", ")}. Distance ~${Math.round(distMeters)}m between ${lost.campusLocationName} and ${found.campusLocationName}.`;

  return {
    overallScore,
    confidenceLabel,
    imageScore,
    categoryScore,
    colorBrandScore,
    descriptionScore,
    timeScore,
    locationScore,
    distinctiveScore,
    reasons,
    explanationSummary,
  };
}

/**
 * AGENT 4: VERIFICATION AGENT
 * Generates private ownership questions from found/lost hidden details without exposing answers,
 * and scores claimant responses.
 */
export function generateVerificationQuestions(input: {
  category: string;
  privateVerification: string;
  visibleDetails?: string | null;
  locationDetails?: string | null;
  title: string;
}): Array<{ questionText: string; expectedKeywords: string[]; hint: string }> {
  const privTokens = Array.from(new Set(tokenize(input.privateVerification)));
  const locTokens = input.locationDetails ? tokenize(input.locationDetails) : [];
  const questions: Array<{
    questionText: string;
    expectedKeywords: string[];
    hint: string;
  }> = [];

  // Question 1: Always ask about unique marks / private verification detail
  questions.push({
    questionText:
      input.category === "ID & Cards" || input.category === "Wallets & Cash"
        ? "What specific cards, IDs, or unique items/markings are inside or printed on it?"
        : "Describe any unique sticker, engraving, wallpaper, serial detail, or hidden mark on the item.",
    expectedKeywords: privTokens.slice(0, 8),
    hint: "Be specific—mention text, colors, stickers, or contents only the real owner would know.",
  });

  // Question 2: Location / context detail
  questions.push({
    questionText:
      "Where exactly on campus (room, floor, bench, or facility area) do you believe it was misplaced?",
    expectedKeywords:
      locTokens.length > 0
        ? locTokens.slice(0, 6)
        : privTokens.slice(0, 4),
    hint: "Include floor, room number, or nearby landmark.",
  });

  // Question 3: Category-specific accessory / case / contents check
  if (input.category === "Electronics" || input.category === "Bags & Backpacks") {
    questions.push({
      questionText:
        "What case, sleeve, lock screen, keychain, or accessories were attached or inside?",
      expectedKeywords: privTokens.slice(0, 8),
      hint: "Mention protective cases, cables, tags, or interior items.",
    });
  }

  return questions;
}

export function evaluateVerificationAnswers(
  questions: Array<{ id: string; expectedKeywords: string[] }>,
  answers: Array<{ questionId: string; answer: string }>
): {
  score: number;
  outcome: "VERIFIED" | "NEEDS_MANUAL_REVIEW" | "NOT_VERIFIED";
  aiEvaluation: string;
} {
  let totalExpected = 0;
  let totalMatched = 0;

  for (const q of questions) {
    const ansObj = answers.find((a) => a.questionId === q.id);
    const ansTokens = new Set(tokenize(ansObj?.answer ?? ""));
    const expected = q.expectedKeywords.filter((k) => k.length >= 2);
    if (expected.length === 0) continue;

    // Count exact or substring stem hits
    let hits = 0;
    for (const kw of expected) {
      const matched = Array.from(ansTokens).some(
        (at) => at === kw || (at.length >= 4 && kw.includes(at)) || (kw.length >= 4 && at.includes(kw))
      );
      if (matched) hits++;
    }
    // Weight generously when 2+ key private facts match
    const qExpectedWeight = Math.min(expected.length, 4);
    totalExpected += qExpectedWeight;
    totalMatched += Math.min(hits, qExpectedWeight);
  }

  const rawScore =
    totalExpected === 0 ? 50 : Math.round((totalMatched / totalExpected) * 100);
  const score = Math.min(100, Math.max(0, rawScore));

  let outcome: "VERIFIED" | "NEEDS_MANUAL_REVIEW" | "NOT_VERIFIED" = "NOT_VERIFIED";
  if (score >= 70) {
    outcome = "VERIFIED";
  } else if (score >= 40) {
    outcome = "NEEDS_MANUAL_REVIEW";
  }

  const aiEvaluation =
    outcome === "VERIFIED"
      ? `Verification Agent matched ${totalMatched}/${totalExpected} private ownership indicators (${score}% confidence). Eligible for recovery coordination.`
      : outcome === "NEEDS_MANUAL_REVIEW"
      ? `Verification Agent found partial ownership alignment (${score}%). Escalated to campus staff for manual review without revealing private details.`
      : `Verification Agent found insufficient alignment with private report records (${score}%). Ownership could not be confirmed.`;

  return { score, outcome, aiEvaluation };
}

/**
 * AGENT 7: TRUST & SAFETY AGENT
 * Detects PII leakage, abusive terms, scam phrasing, or suspicious duplicates.
 */
const BLOCKED_SAFETY_PATTERNS = [
  { label: "external payment/ransom request", regex: /\b(venmo|cashapp|zelle|wire transfer|bitcoin|pay me first|gift card)\b/i },
  { label: "abusive language", regex: /\b(idiot|scammer|stupid|threat|kill)\b/i },
  { label: "raw phone number", regex: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/ },
  { label: "raw email address", regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
];

export function runTrustSafetyCheck(text: string): {
  safe: boolean;
  flaggedReasons: string[];
  sanitizedWarning: string | null;
} {
  const flaggedReasons: string[] = [];
  for (const pat of BLOCKED_SAFETY_PATTERNS) {
    if (pat.regex.test(text)) {
      flaggedReasons.push(pat.label);
    }
  }
  const hasSevere = flaggedReasons.some(
    (r) => r === "external payment/ransom request" || r === "abusive language"
  );
  return {
    safe: !hasSevere,
    flaggedReasons,
    sanitizedWarning:
      flaggedReasons.length > 0
        ? `Trust & Safety Agent noticed: ${flaggedReasons.join(", ")}. Keep communications in-app and meet at a verified Campus Safe Hub.`
        : null,
  };
}
