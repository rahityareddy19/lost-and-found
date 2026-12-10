import { describe, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  runImageIntelligenceAgent,
  runImageIntelligenceAgentWithVision,
} from "../src/lib/agents/intelligence";
import { withEnvAsync } from "./helpers/env";

const FAKE_KEY = "test-gemini-key-not-real";
const INPUT = {
  fileName: "sony-black-headphones.png",
  title: "Sony WH-1000XM5",
  category: "Electronics",
  mimeType: "image/png",
  imageData: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
};

/** Wraps a model answer in the Gemini `generateContent` response envelope. */
function geminiResponse(answer: unknown, status = 200): Response {
  const text = typeof answer === "string" ? answer : JSON.stringify(answer);
  return Response.json({ candidates: [{ content: { parts: [{ text }] } }] }, { status });
}

function mockFetch(t: TestContext, impl: () => Promise<Response>) {
  return t.mock.method(globalThis, "fetch", impl);
}

/** Runs the vision agent with a configured key, silencing expected fallback warnings. */
function runWithKey(t: TestContext) {
  t.mock.method(console, "warn", () => {});
  return withEnvAsync({ GEMINI_API_KEY: FAKE_KEY }, () =>
    runImageIntelligenceAgentWithVision(INPUT)
  );
}

describe("Image agent vision upgrade", () => {
  test("uses the deterministic agent and makes no network call without an API key", async (t) => {
    const fetchMock = mockFetch(t, async () => geminiResponse({}));
    const result = await withEnvAsync({ GEMINI_API_KEY: undefined }, () =>
      runImageIntelligenceAgentWithVision(INPUT)
    );
    assert.equal(fetchMock.mock.callCount(), 0);
    assert.deepEqual(result, runImageIntelligenceAgent(INPUT));
  });

  test("merges a valid Gemini answer and sends the key in a header, never the URL", async (t) => {
    const fetchMock = mockFetch(t, async () =>
      geminiResponse({
        aiCategory: "Electronics",
        aiColor: "Midnight Blue",
        aiBrand: "Sony",
        aiTags: ["Headphones", "Over-Ear", "Wireless"],
        aiSummary: "AI-assisted visual scan detected over-ear headphones.",
      })
    );
    const result = await runWithKey(t);

    assert.equal(result.aiColor, "Midnight Blue");
    assert.equal(result.aiBrand, "Sony");
    assert.deepEqual(result.aiTags, ["headphones", "over-ear", "wireless"]);
    assert.equal(result.visualVector.length, 16);

    assert.equal(fetchMock.mock.callCount(), 1);
    const [url, init] = fetchMock.mock.calls[0]!.arguments as [string, RequestInit];
    assert.ok(!String(url).includes(FAKE_KEY), "API key must not appear in the URL");
    assert.equal(new Headers(init.headers).get("x-goog-api-key"), FAKE_KEY);
    assert.ok(init.signal, "the request has a timeout signal");
  });

  test("falls back field-by-field when the model returns invalid values", async (t) => {
    mockFetch(t, async () =>
      geminiResponse({
        aiCategory: "Spaceships",
        aiColor: "x".repeat(41),
        aiBrand: "Sony",
        aiTags: [],
      })
    );
    const fallback = runImageIntelligenceAgent(INPUT);
    const result = await runWithKey(t);

    assert.equal(result.aiCategory, fallback.aiCategory, "unknown category is ignored");
    assert.equal(result.aiColor, fallback.aiColor, "oversized colour is ignored");
    assert.deepEqual(result.aiTags, fallback.aiTags, "empty tag list is ignored");
    assert.equal(result.aiBrand, "Sony", "valid fields are still used");
  });

  test("caps the number of model tags", async (t) => {
    mockFetch(t, async () =>
      geminiResponse({ aiTags: Array.from({ length: 20 }, (_, i) => `tag${i}`) })
    );
    const result = await runWithKey(t);
    assert.equal(result.aiTags.length, 8);
  });

  const failures: Array<[string, () => Promise<Response>]> = [
    ["an HTTP error", async () => geminiResponse({}, 503)],
    ["a network failure", async () => Promise.reject(new TypeError("fetch failed"))],
    ["non-JSON model text", async () => geminiResponse("Sorry, I cannot help with that.")],
    ["an unexpected envelope", async () => Response.json({ unexpected: true })],
  ];
  for (const [label, impl] of failures) {
    test(`falls back to deterministic analysis on ${label}`, async (t) => {
      mockFetch(t, impl);
      const result = await runWithKey(t);
      assert.deepEqual(result, runImageIntelligenceAgent(INPUT));
    });
  }
});
