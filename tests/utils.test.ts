import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  REPORT_CODE_PREFIXES,
  cn,
  formatDateTime,
  formatRelativeTime,
  generateReportCode,
  haversineMeters,
  safeJsonParse,
  secureRandomInt,
} from "../src/lib/utils";
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS, freezeClock } from "./helpers/clock";

const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);

describe("formatRelativeTime", () => {
  const buckets: Array<[string, number, string]> = [
    ["under a minute", 30 * SECOND_MS, "Just now"],
    ["minutes", 5 * MINUTE_MS, "5m ago"],
    ["59 minutes", 59 * MINUTE_MS, "59m ago"],
    ["hours", 3 * HOUR_MS, "3h ago"],
    ["23 hours", 23 * HOUR_MS + 59 * MINUTE_MS, "23h ago"],
    ["days", 2 * DAY_MS, "2d ago"],
    ["29 days", 29 * DAY_MS, "29d ago"],
  ];

  for (const [label, ago, expected] of buckets) {
    test(`formats ${label} as "${expected}"`, (t) => {
      freezeClock(t, NOW);
      assert.equal(formatRelativeTime(new Date(NOW - ago)), expected);
    });
  }

  test("falls back to an absolute date after 30 days", (t) => {
    freezeClock(t, NOW);
    assert.match(formatRelativeTime(new Date(NOW - 45 * DAY_MS)), /^[A-Z][a-z]{2} \d{1,2}, 2026$/);
  });

  test("accepts ISO strings", (t) => {
    freezeClock(t, NOW);
    assert.equal(formatRelativeTime(new Date(NOW - 2 * HOUR_MS).toISOString()), "2h ago");
  });

  test('treats timestamps slightly in the future as "Just now"', (t) => {
    freezeClock(t, NOW);
    assert.equal(formatRelativeTime(new Date(NOW + 5 * SECOND_MS)), "Just now");
  });
});

describe("safeJsonParse", () => {
  test("parses valid JSON", () => {
    assert.deepEqual(safeJsonParse('{"tags":["black","sony"]}', {}), { tags: ["black", "sony"] });
    assert.deepEqual(safeJsonParse("[0.1,0.2]", []), [0.1, 0.2]);
  });

  test("returns the fallback for empty or malformed input", () => {
    const fallback = ["fallback"];
    assert.equal(safeJsonParse(null, fallback), fallback);
    assert.equal(safeJsonParse(undefined, fallback), fallback);
    assert.equal(safeJsonParse("", fallback), fallback);
    assert.equal(safeJsonParse("{not json", fallback), fallback);
  });
});

describe("haversineMeters", () => {
  test("is zero for identical points", () => {
    assert.equal(haversineMeters(42.3601, -71.0942, 42.3601, -71.0942), 0);
  });

  test("one degree of latitude is ~111.2 km", () => {
    assert.ok(Math.abs(haversineMeters(0, 0, 1, 0) - 111_195) < 1);
  });

  test("matches a known city-pair distance (London to Paris ~343.6 km)", () => {
    const meters = haversineMeters(51.5074, -0.1278, 48.8566, 2.3522);
    assert.ok(Math.abs(meters - 343_560) < 1_000, `got ${meters}`);
  });

  test("is symmetric", () => {
    const ab = haversineMeters(42.3601, -71.0942, 42.3568, -71.0958);
    const ba = haversineMeters(42.3568, -71.0958, 42.3601, -71.0942);
    assert.ok(Math.abs(ab - ba) < 1e-6);
    assert.ok(ab > 300 && ab < 450, "two campus buildings are a few hundred metres apart");
  });
});

describe("secureRandomInt", () => {
  test("stays within [0, max)", () => {
    for (let i = 0; i < 200; i++) {
      const value = secureRandomInt(7);
      assert.ok(Number.isInteger(value) && value >= 0 && value < 7, `got ${value}`);
    }
    assert.equal(secureRandomInt(1), 0);
  });

  test("rejects invalid bounds", () => {
    for (const bad of [0, -1, 1.5, Number.NaN, 2 ** 32 + 1]) {
      assert.throws(() => secureRandomInt(bad), RangeError, `bound ${bad}`);
    }
  });

  test("uses rejection sampling to avoid modulo bias", (t) => {
    // For max = 3 the unbiased limit is 2^32 - 1, so 0xFFFFFFFF must be redrawn.
    const draws = [0xffffffff, 5];
    const getRandomValues = t.mock.method(
      globalThis.crypto,
      "getRandomValues",
      <T extends ArrayBufferView | null>(array: T): T => {
        (array as unknown as Uint32Array)[0] = draws.shift() ?? 0;
        return array;
      }
    );
    assert.equal(secureRandomInt(3), 5 % 3);
    assert.equal(getRandomValues.mock.callCount(), 2);
  });
});

describe("generateReportCode", () => {
  test("uses the PREFIX-NNNN-XXXX format for every prefix", () => {
    for (const prefix of REPORT_CODE_PREFIXES) {
      for (let i = 0; i < 50; i++) {
        assert.match(generateReportCode(prefix), new RegExp(`^${prefix}-[1-9]\\d{3}-[A-Z0-9]{4}$`));
      }
    }
  });

  test("produces distinct codes across calls", () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateReportCode("LST")));
    assert.ok(codes.size >= 199);
  });
});

describe("formatDateTime", () => {
  test("renders a short US-style date", () => {
    assert.equal(formatDateTime(new Date(2026, 2, 4, 12)), "Mar 4, 2026");
    assert.equal(formatDateTime(new Date(2026, 11, 10, 12).toISOString()), "Dec 10, 2026");
  });
});

describe("cn", () => {
  test("merges conditional classes and resolves Tailwind conflicts", () => {
    const hidden = false;
    assert.equal(cn("px-2 py-1", hidden && "hidden", "px-4"), "py-1 px-4");
  });
});
