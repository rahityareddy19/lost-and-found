import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  buildWeeklyTrend,
  mergeCategoryCounts,
  mergeLocationCounts,
  percentage,
  shortenLabel,
  startOfUtcWeek,
  trendWindowStart,
} from "../src/lib/admin/analytics";
import { ADMIN_CHART_LABEL_MAX } from "../src/lib/admin/constants";

const utc = (iso: string) => new Date(`${iso}Z`);

describe("percentage", () => {
  test("rounds to a whole percent", () => {
    assert.equal(percentage(1, 3), 33);
    assert.equal(percentage(2, 3), 67);
    assert.equal(percentage(5, 5), 100);
  });

  test("returns null instead of a fake value when there is no data", () => {
    assert.equal(percentage(0, 0), null);
  });
});

describe("mergeCategoryCounts", () => {
  test("combines lost and found counts and sorts by total", () => {
    const merged = mergeCategoryCounts(
      [
        { key: "Electronics", count: 4 },
        { key: "Keys & Access", count: 1 },
      ],
      [
        { key: "Electronics", count: 3 },
        { key: "Wallets & Cash", count: 2 },
      ]
    );
    assert.deepEqual(merged, [
      { category: "Electronics", lost: 4, found: 3, total: 7 },
      { category: "Wallets & Cash", lost: 0, found: 2, total: 2 },
      { category: "Keys & Access", lost: 1, found: 0, total: 1 },
    ]);
  });

  test("returns an empty list when there are no reports", () => {
    assert.deepEqual(mergeCategoryCounts([], []), []);
  });
});

describe("shortenLabel", () => {
  test("keeps short labels and truncates long ones with an ellipsis", () => {
    assert.equal(shortenLabel("Library"), "Library");
    const long = "Central Science Library North Annex";
    const short = shortenLabel(long);
    assert.equal(short.length, ADMIN_CHART_LABEL_MAX);
    assert.ok(short.endsWith("…"));
    assert.equal(shortenLabel("abcdef", 4), "abc…");
  });
});

describe("mergeLocationCounts", () => {
  test("sums counts per location name and drops unknown ids", () => {
    const names = new Map([
      ["loc-lib", "Central Science Library North Annex"],
      ["loc-gym", "Gym"],
    ]);
    const merged = mergeLocationCounts(
      [
        { key: "loc-gym", count: 2 },
        { key: "loc-lib", count: 3 },
        { key: "loc-lib", count: 4 },
        { key: "loc-deleted", count: 9 },
      ],
      names
    );
    assert.equal(merged.length, 2);
    assert.deepEqual(merged[0], {
      location: shortenLabel("Central Science Library North Annex"),
      fullLocation: "Central Science Library North Annex",
      count: 7,
    });
    assert.deepEqual(merged[1], { location: "Gym", fullLocation: "Gym", count: 2 });
  });
});

describe("weekly buckets", () => {
  test("startOfUtcWeek returns the preceding Monday at midnight UTC", () => {
    const monday = utc("2026-12-07T00:00:00");
    assert.deepEqual(startOfUtcWeek(utc("2026-12-10T15:30:00")), monday, "Thursday");
    assert.deepEqual(startOfUtcWeek(utc("2026-12-07T08:00:00")), monday, "Monday");
    assert.deepEqual(startOfUtcWeek(utc("2026-12-13T23:59:59")), monday, "Sunday");
  });

  test("trendWindowStart goes back whole weeks from the current week", () => {
    assert.deepEqual(trendWindowStart(utc("2026-12-10T15:30:00"), 4), utc("2026-11-16T00:00:00"));
    assert.deepEqual(trendWindowStart(utc("2026-12-10T15:30:00"), 1), utc("2026-12-07T00:00:00"));
  });

  test("buildWeeklyTrend buckets real events into labelled weeks, oldest first", () => {
    const trend = buildWeeklyTrend({
      now: utc("2026-12-10T15:30:00"),
      weeks: 4,
      matchDates: [
        utc("2026-11-16T00:00:00"),
        utc("2026-12-09T10:00:00"),
        utc("2026-12-10T09:00:00"),
        utc("2026-11-15T23:59:59"),
        utc("2026-12-20T00:00:00"),
      ],
      recoveryDates: [utc("2026-11-30T12:00:00")],
    });
    assert.deepEqual(trend, [
      { week: "Nov 16", matched: 1, recovered: 0 },
      { week: "Nov 23", matched: 0, recovered: 0 },
      { week: "Nov 30", matched: 0, recovered: 1 },
      { week: "This week", matched: 2, recovered: 0 },
    ]);
  });
});
