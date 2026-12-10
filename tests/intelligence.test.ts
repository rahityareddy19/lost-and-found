import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  buildVisualSignatureVector,
  computeWeightedMatch,
  evaluateVerificationAnswers,
  generateVerificationQuestions,
  runImageIntelligenceAgent,
  runIntakeAgent,
  runTrustSafetyCheck,
  tokenize,
} from "../src/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "../src/lib/agents/types";
import { DAY_MS } from "./helpers/clock";
import { makeReport, onlyWeight } from "./helpers/fixtures";

function l2Norm(vector: number[]): number {
  return Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
}

describe("tokenize", () => {
  test("lower-cases, strips punctuation and drops stop words and 1-char tokens", () => {
    assert.deepEqual(tokenize("The MacBook-Pro, is LOST near Floor 3!"), ["macbook-pro", "floor"]);
  });

  test("returns an empty list for blank or stop-word-only text", () => {
    assert.deepEqual(tokenize(""), []);
    assert.deepEqual(tokenize("   "), []);
    assert.deepEqual(tokenize("the and of it"), []);
  });

  test("keeps alphanumeric model numbers", () => {
    assert.deepEqual(tokenize("Sony WH-1000XM5"), ["sony", "wh-1000xm5"]);
  });
});

describe("buildVisualSignatureVector", () => {
  test("always returns a 16-dimension unit vector", () => {
    const vector = buildVisualSignatureVector({
      category: "Electronics",
      color: "Black",
      brand: "Sony",
      tags: ["headphones", "over-ear"],
      title: "Sony WH-1000XM5",
    });
    assert.equal(vector.length, 16);
    assert.ok(Math.abs(l2Norm(vector) - 1) < 1e-3, `norm was ${l2Norm(vector)}`);
    assert.ok(vector.every((v) => v > 0 && v <= 1));
  });

  test("is uniform for an input without traits", () => {
    assert.deepEqual(buildVisualSignatureVector({}), new Array(16).fill(0.25));
  });

  test("is deterministic and sensitive to traits", () => {
    const a = buildVisualSignatureVector({ category: "Electronics", color: "Black" });
    const b = buildVisualSignatureVector({ category: "Electronics", color: "Black" });
    const c = buildVisualSignatureVector({ category: "Wallets & Cash", color: "Brown" });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
  });
});

describe("Intake Agent", () => {
  test("flags every missing field and keeps the baseline completeness score", () => {
    const result = runIntakeAgent({ title: "Thing", category: "Other", description: "short" });
    assert.equal(result.suggestedCategory, "Other");
    assert.deepEqual(result.missingFields, [
      "color",
      "brand",
      "distinctive marks or unique identifier",
    ]);
    assert.equal(result.completenessScore, 55);
    assert.ok(result.descriptionSuggestion?.includes("color"));
  });

  test("caps completeness at 100 and offers no tip when nothing is missing", () => {
    const result = runIntakeAgent({
      title: "Brown leather wallet",
      category: "Wallets & Cash",
      description: "Bifold leather wallet with a student ID and a transit card inside it.",
      brand: "Fossil",
      color: "Brown",
      distinctiveMarks: "Initials A.L. embossed inside",
    });
    assert.equal(result.completenessScore, 100);
    assert.deepEqual(result.missingFields, []);
    assert.equal(result.descriptionSuggestion, null);
    assert.ok(result.extractedAttributes.some((a) => a.key === "brand" && a.value === "Fossil"));
  });
});

describe("Image Intelligence Agent", () => {
  test("falls back to neutral labels when nothing is recognisable", () => {
    const result = runImageIntelligenceAgent({ fileName: "IMG_0001.jpg", category: "Other" });
    assert.equal(result.aiColor, "Neutral / Multi-tone");
    assert.equal(result.aiBrand, "Unbranded / Not visible");
    assert.ok(result.aiTags.length <= 8);
    assert.equal(result.visualVector.length, 16);
  });

  test("prefers explicit user-supplied colour and brand", () => {
    const result = runImageIntelligenceAgent({
      fileName: "black-bottle.png",
      color: "Teal",
      brand: "Yeti",
    });
    assert.equal(result.aiColor, "Teal");
    assert.equal(result.aiBrand, "Yeti");
  });
});

describe("Matching Agent with custom weights", () => {
  test("category-only weighting scores 100 for the same category and 15 otherwise", () => {
    const weights = onlyWeight("category");
    const lost = makeReport();
    assert.equal(computeWeightedMatch(lost, makeReport({ id: "f1" }), weights).overallScore, 100);
    const other = makeReport({ id: "f2", category: "Wallets & Cash" });
    assert.equal(computeWeightedMatch(lost, other, weights).overallScore, 15);
  });

  test("category comparison is case-insensitive", () => {
    const result = computeWeightedMatch(
      makeReport(),
      makeReport({ category: "electronics" }),
      onlyWeight("category")
    );
    assert.equal(result.categoryScore, 100);
  });

  test("time-only weighting decays with the gap between lost and found dates", () => {
    const lost = makeReport();
    const foundAfter = (days: number) =>
      makeReport({ date: new Date(lost.date.getTime() + days * DAY_MS) });
    const score = (days: number) =>
      computeWeightedMatch(lost, foundAfter(days), onlyWeight("time")).overallScore;

    assert.equal(score(0), 100);
    assert.equal(score(1), 90);
    assert.equal(score(2), 78);
    assert.equal(score(5), 58);
    assert.equal(score(10), 38);
    assert.equal(score(30), 20);
  });

  test("location-only weighting rewards the same building and nearby points", () => {
    const lost = makeReport();
    const sameBuilding = makeReport({ latitude: 42.37, longitude: -71.1 });
    const farAway = makeReport({ campusLocationId: "loc-far", latitude: 42.4, longitude: -71.2 });
    assert.equal(
      computeWeightedMatch(lost, sameBuilding, onlyWeight("location")).overallScore,
      100
    );
    assert.equal(computeWeightedMatch(lost, farAway, onlyWeight("location")).overallScore, 20);
  });

  test("scores identical reports as a STRONG match with readable reasons", () => {
    const result = computeWeightedMatch(
      makeReport(),
      makeReport({ id: "f1" }),
      DEFAULT_MATCH_WEIGHTS
    );
    assert.equal(result.confidenceLabel, "STRONG");
    assert.ok(result.reasons.includes("Same category"));
    assert.ok(result.reasons.includes("Nearby location"));
    assert.match(result.explanationSummary, /Distance ~0m/);
  });

  test("keeps every factor score within 0-100", () => {
    const result = computeWeightedMatch(
      makeReport(),
      makeReport({
        title: "Keys",
        category: "Keys & Access",
        description: "Ring of keys",
        brand: null,
        model: null,
        color: null,
        distinctiveText: null,
        date: new Date("2026-01-01T00:00:00Z"),
        campusLocationId: "loc-x",
        latitude: 40,
        longitude: -70,
      }),
      DEFAULT_MATCH_WEIGHTS
    );
    for (const key of [
      "overallScore",
      "imageScore",
      "categoryScore",
      "colorBrandScore",
      "descriptionScore",
      "timeScore",
      "locationScore",
      "distinctiveScore",
    ] as const) {
      assert.ok(result[key] >= 0 && result[key] <= 100, `${key}=${result[key]}`);
    }
    assert.equal(result.confidenceLabel, "WEAK");
  });

  test("ignores private attributes when comparing distinctive details", () => {
    const secret = [{ key: "engraving", value: "zebra quokka", isPrivate: true }];
    const result = computeWeightedMatch(
      makeReport({ distinctiveText: null, attributes: secret }),
      makeReport({ distinctiveText: null, attributes: secret }),
      onlyWeight("distinctive")
    );
    assert.equal(result.distinctiveScore, 35, "private-only attributes give the neutral score");
  });
});

describe("Verification Agent", () => {
  const questions = [{ id: "q1", expectedKeywords: ["orange", "fox", "sticker", "rainier"] }];

  test("partial answers fall in the NEEDS_MANUAL_REVIEW band", () => {
    const result = evaluateVerificationAnswers(questions, [
      { questionId: "q1", answer: "It has an orange fox on it" },
    ]);
    assert.equal(result.score, 50);
    assert.equal(result.outcome, "NEEDS_MANUAL_REVIEW");
  });

  test("never echoes private keywords in its evaluation text", () => {
    for (const answer of ["orange fox sticker rainier", "orange fox", "no idea"]) {
      const { aiEvaluation } = evaluateVerificationAnswers(questions, [
        { questionId: "q1", answer },
      ]);
      for (const keyword of questions[0]!.expectedKeywords) {
        assert.ok(!aiEvaluation.toLowerCase().includes(keyword), `leaked "${keyword}"`);
      }
    }
  });

  test("a missing answer counts as no match", () => {
    const result = evaluateVerificationAnswers(questions, []);
    assert.equal(result.score, 0);
    assert.equal(result.outcome, "NOT_VERIFIED");
  });

  test("questions never reveal the private verification details", () => {
    const privateVerification = "Mt Rainier sunrise lock screen and initials ZQ on the lid";
    const generated = generateVerificationQuestions({
      category: "Electronics",
      privateVerification,
      locationDetails: "Floor 3 quiet pod 3B",
      title: "MacBook Pro",
    });
    assert.equal(generated.length, 3, "electronics get an accessory question");
    for (const q of generated) {
      const visible = `${q.questionText} ${q.hint}`.toLowerCase();
      for (const secret of ["rainier", "sunrise", "initials", "zq"]) {
        assert.ok(!visible.includes(secret), `question text leaked "${secret}"`);
      }
    }
  });

  test("wallets get a contents question and no accessory question", () => {
    const generated = generateVerificationQuestions({
      category: "Wallets & Cash",
      privateVerification: "Blue library card and a concert ticket stub",
      title: "Wallet",
    });
    assert.equal(generated.length, 2);
    assert.match(generated[0]!.questionText, /cards, IDs/);
  });
});

describe("Trust & Safety Agent", () => {
  test("passes a clean coordination message without warnings", () => {
    const result = runTrustSafetyCheck(
      "Hi! I can meet at the library security desk tomorrow at 3pm."
    );
    assert.deepEqual(result, { safe: true, flaggedReasons: [], sanitizedWarning: null });
  });

  test("blocks abusive language", () => {
    const result = runTrustSafetyCheck("You are a scammer");
    assert.equal(result.safe, false);
    assert.ok(result.flaggedReasons.includes("abusive language"));
  });

  test("warns about, but allows, sharing an email address", () => {
    const result = runTrustSafetyCheck("Email me at ada@campus.edu");
    assert.equal(result.safe, true);
    assert.deepEqual(result.flaggedReasons, ["raw email address"]);
    assert.match(result.sanitizedWarning ?? "", /Keep communications in-app/);
  });

  test("reports every matching concern at once", () => {
    const result = runTrustSafetyCheck("Venmo me first, call 617-555-0199");
    assert.equal(result.safe, false);
    assert.ok(result.flaggedReasons.includes("external payment/ransom request"));
    assert.ok(result.flaggedReasons.includes("raw phone number"));
  });
});
