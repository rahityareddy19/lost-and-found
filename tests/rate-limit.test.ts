import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  checkRateLimit,
  getTrackedRateLimitKeyCount,
  resetRateLimits,
} from "../src/lib/rate-limit";
import { MINUTE_MS, SECOND_MS, freezeClock } from "./helpers/clock";

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);

beforeEach(() => resetRateLimits());

describe("checkRateLimit", () => {
  test("counts down the remaining budget", (t) => {
    freezeClock(t, T0);
    const key = randomUUID();
    assert.deepEqual(checkRateLimit(key, 3, 60 * SECOND_MS), {
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    assert.equal(checkRateLimit(key, 3, 60 * SECOND_MS).remaining, 1);
    assert.equal(checkRateLimit(key, 3, 60 * SECOND_MS).remaining, 0);
    const blocked = checkRateLimit(key, 3, 60 * SECOND_MS);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
  });

  test("reports how long until the oldest request leaves the window", (t) => {
    const setNow = freezeClock(t, T0);
    const key = randomUUID();
    checkRateLimit(key, 1, 60 * SECOND_MS);
    setNow(T0 + 15 * SECOND_MS);
    assert.equal(checkRateLimit(key, 1, 60 * SECOND_MS).retryAfterSeconds, 45);
    setNow(T0 + 59_900);
    assert.equal(
      checkRateLimit(key, 1, 60 * SECOND_MS).retryAfterSeconds,
      1,
      "never reports less than one second"
    );
  });

  test("allows requests again once the sliding window has passed", (t) => {
    const setNow = freezeClock(t, T0);
    const key = randomUUID();
    assert.equal(checkRateLimit(key, 2, 10 * SECOND_MS).allowed, true);
    setNow(T0 + 4 * SECOND_MS);
    assert.equal(checkRateLimit(key, 2, 10 * SECOND_MS).allowed, true);
    setNow(T0 + 9 * SECOND_MS);
    assert.equal(checkRateLimit(key, 2, 10 * SECOND_MS).allowed, false);

    // The first request (T0) expires; the second (T0 + 4s) is still in the window.
    setNow(T0 + 10 * SECOND_MS);
    const reopened = checkRateLimit(key, 2, 10 * SECOND_MS);
    assert.equal(reopened.allowed, true);
    assert.equal(reopened.remaining, 0);
    assert.equal(checkRateLimit(key, 2, 10 * SECOND_MS).allowed, false);
  });

  test("blocked attempts do not extend the window", (t) => {
    const setNow = freezeClock(t, T0);
    const key = randomUUID();
    checkRateLimit(key, 1, 10 * SECOND_MS);
    for (let i = 1; i <= 5; i++) {
      setNow(T0 + i * SECOND_MS);
      assert.equal(checkRateLimit(key, 1, 10 * SECOND_MS).allowed, false);
    }
    setNow(T0 + 10 * SECOND_MS);
    assert.equal(checkRateLimit(key, 1, 10 * SECOND_MS).allowed, true);
  });

  test("tracks keys independently", (t) => {
    freezeClock(t, T0);
    const alice = randomUUID();
    const bob = randomUUID();
    assert.equal(checkRateLimit(alice, 1, 60 * SECOND_MS).allowed, true);
    assert.equal(checkRateLimit(alice, 1, 60 * SECOND_MS).allowed, false);
    assert.equal(checkRateLimit(bob, 1, 60 * SECOND_MS).allowed, true);
  });
});

describe("rate limiter memory bounds", () => {
  test("resetRateLimits clears every bucket", (t) => {
    freezeClock(t, T0);
    checkRateLimit(randomUUID(), 1, MINUTE_MS);
    checkRateLimit(randomUUID(), 1, MINUTE_MS);
    assert.equal(getTrackedRateLimitKeyCount(), 2);
    resetRateLimits();
    assert.equal(getTrackedRateLimitKeyCount(), 0);
  });

  test("expired buckets are swept on a later call", (t) => {
    const setNow = freezeClock(t, T0);
    for (let i = 0; i < 25; i++) checkRateLimit(`stale-${i}`, 5, 10 * SECOND_MS);
    assert.equal(getTrackedRateLimitKeyCount(), 25);

    setNow(T0 + 2 * MINUTE_MS);
    checkRateLimit("fresh", 5, 10 * SECOND_MS);
    assert.equal(getTrackedRateLimitKeyCount(), 1, "only the fresh key survives the sweep");
  });

  test("active buckets survive a sweep", (t) => {
    const setNow = freezeClock(t, T0);
    const key = randomUUID();
    checkRateLimit(key, 1, 5 * MINUTE_MS);
    setNow(T0 + 2 * MINUTE_MS);
    assert.equal(checkRateLimit(key, 1, 5 * MINUTE_MS).allowed, false);
  });

  test("a flood of unique keys is capped and evicts the least recently used key", (t) => {
    freezeClock(t, T0);
    const first = "flood-0";
    const total = 10_050;
    for (let i = 0; i < total; i++) checkRateLimit(`flood-${i}`, 1, MINUTE_MS);

    const tracked = getTrackedRateLimitKeyCount();
    assert.ok(tracked < total, `tracked ${tracked} keys; expected a cap below ${total}`);
    assert.equal(
      checkRateLimit(first, 1, MINUTE_MS).allowed,
      true,
      "the oldest key was evicted, so its budget restarted"
    );
    assert.equal(
      checkRateLimit(`flood-${total - 1}`, 1, MINUTE_MS).allowed,
      false,
      "recent keys keep their budget"
    );
  });
});
