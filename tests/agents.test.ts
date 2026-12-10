import test from "node:test";
import assert from "node:assert/strict";
import {
  computeWeightedMatch,
  evaluateVerificationAnswers,
  generateVerificationQuestions,
  runImageIntelligenceAgent,
  runIntakeAgent,
  runTrustSafetyCheck,
} from "../src/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "../src/lib/agents/types";
import { checkRateLimit } from "../src/lib/rate-limit";
import { signSessionToken, verifySessionToken } from "../src/lib/auth";

test("Intake Agent classifies item, extracts brand/color/keywords, and scores completeness", () => {
  const result = runIntakeAgent({
    title: 'Space Gray MacBook Pro 14"',
    category: "Other",
    description: "Left near floor 3 quiet pods with orange fox sticker on the corner.",
    brand: "",
    color: "",
    distinctiveMarks: "Orange fox sticker",
  });

  assert.equal(result.suggestedCategory, "Electronics");
  assert.ok(result.extractedAttributes.some((a) => a.key === "brand" && a.value === "Macbook"));
  assert.ok(result.extractedAttributes.some((a) => a.key === "color" && a.value === "Space Gray"));
  assert.ok(result.completenessScore >= 75);
});

test("Image Intelligence Agent extracts visual tags and normalized signature vector", () => {
  const res = runImageIntelligenceAgent({
    fileName: "sony-black-headphones.png",
    title: "Sony WH-1000XM5",
    category: "Electronics",
  });

  assert.equal(res.aiCategory, "Electronics");
  assert.equal(res.aiColor, "Black");
  assert.equal(res.aiBrand, "Sony");
  assert.ok(res.aiTags.includes("headphones") || res.aiTags.includes("sony"));
  assert.equal(res.visualVector.length, 16);
});

test("Matching Agent scores matching lost/found pair higher than unrelated item", () => {
  const baseDate = new Date("2026-12-10T10:00:00Z");
  const lostLaptop = {
    id: "l1",
    title: 'Space Gray MacBook Pro 14"',
    category: "Electronics",
    description: "MacBook Pro with orange fox sticker left in Science Library floor 3",
    brand: "Apple",
    model: "MacBook Pro 14",
    color: "Space Gray",
    distinctiveText: "Orange fox sticker",
    date: baseDate,
    latitude: 42.3601,
    longitude: -71.0942,
    campusLocationId: "loc-lib",
    campusLocationName: "Central Science Library",
    images: [],
    attributes: [{ key: "sticker", value: "orange fox" }],
  };

  const foundLaptop = {
    id: "f1",
    title: "Apple MacBook Pro 14-inch Space Gray",
    category: "Electronics",
    description: "Found MacBook Pro in dark shell with orange fox sticker in Library",
    brand: "Apple",
    model: "MacBook Pro 14",
    color: "Space Gray",
    distinctiveText: "Orange fox sticker",
    date: new Date("2026-12-10T12:00:00Z"),
    latitude: 42.3601,
    longitude: -71.0942,
    campusLocationId: "loc-lib",
    campusLocationName: "Central Science Library",
    images: [],
    attributes: [{ key: "sticker", value: "orange fox" }],
  };

  const foundBottle = {
    id: "f2",
    title: "Teal Hydro Flask Bottle",
    category: "Water Bottles & Gear",
    description: "Insulated water bottle near track",
    brand: "Hydro Flask",
    model: null,
    color: "Teal",
    distinctiveText: "Climbing sticker",
    date: new Date("2026-12-01T12:00:00Z"),
    latitude: 42.3568,
    longitude: -71.0958,
    campusLocationId: "loc-rec",
    campusLocationName: "Campus Recreation Center",
    images: [],
    attributes: [],
  };

  const goodMatch = computeWeightedMatch(lostLaptop, foundLaptop, DEFAULT_MATCH_WEIGHTS);
  const poorMatch = computeWeightedMatch(lostLaptop, foundBottle, DEFAULT_MATCH_WEIGHTS);

  assert.ok(goodMatch.overallScore >= 72);
  assert.equal(goodMatch.confidenceLabel, "STRONG");
  assert.ok(poorMatch.overallScore < 45);
  assert.ok(goodMatch.overallScore > poorMatch.overallScore);
});

test("Verification Agent evaluates ownership answers accurately without leaking secrets", () => {
  const qs = generateVerificationQuestions({
    category: "Electronics",
    privateVerification: "Orange fox sticker and Mt Rainier sunrise wallpaper",
    locationDetails: "Floor 3 quiet pod 3B",
    title: "MacBook Pro",
  });
  assert.ok(qs.length >= 2);

  const mapped = qs.map((q, idx) => ({ id: `q${idx}`, expectedKeywords: q.expectedKeywords }));
  const strongAttempt = evaluateVerificationAnswers(
    mapped,
    mapped.map((q) => ({
      questionId: q.id,
      answer: "Orange fox sticker, Mt Rainier sunrise wallpaper, floor 3 pod 3B",
    }))
  );
  assert.equal(strongAttempt.outcome, "VERIFIED");
  assert.ok(strongAttempt.score >= 70);

  const weakAttempt = evaluateVerificationAnswers(
    mapped,
    mapped.map((q) => ({ questionId: q.id, answer: "I don't know maybe black" }))
  );
  assert.equal(weakAttempt.outcome, "NOT_VERIFIED");
});

test("Trust & Safety Agent blocks scam phrases and warns on raw PII", () => {
  const scam = runTrustSafetyCheck("Send me a gift card or venmo before pickup");
  assert.equal(scam.safe, false);
  assert.ok(scam.flaggedReasons.includes("external payment/ransom request"));

  const pii = runTrustSafetyCheck("Call me at 617-555-0199");
  assert.equal(pii.safe, true);
  assert.ok(pii.sanitizedWarning !== null);
});

test("Rate limiter and signed session tokens enforce security invariants", () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);

  const token = signSessionToken({ userId: "u1", email: "a@b.edu", role: "STUDENT" });
  const verified = verifySessionToken(token);
  assert.equal(verified?.userId, "u1");
  assert.equal(verifySessionToken(`${token}tampered`), null);
});
