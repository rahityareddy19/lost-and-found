import type { TestContext } from "node:test";

/**
 * Freezes `Date.now()` for the current test and returns a setter to move the
 * clock. The mock is attached to the test context, so it is restored
 * automatically when the test finishes.
 */
export function freezeClock(t: TestContext, startMs: number): (nextMs: number) => void {
  let now = startMs;
  t.mock.method(Date, "now", () => now);
  return (nextMs: number) => {
    now = nextMs;
  };
}

export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
