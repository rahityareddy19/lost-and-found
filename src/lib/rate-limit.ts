/**
 * In-memory sliding-window rate limiter.
 *
 * Limitation: buckets live in this process's memory, so budgets are enforced
 * per server instance and reset on restart or serverless cold start. That is
 * an acceptable abuse speed-bump for a single-instance campus deployment; a
 * horizontally scaled deployment should back `checkRateLimit` with a shared
 * store (e.g. Redis) while keeping the same signature.
 *
 * Memory is bounded two ways: buckets whose newest hit is older than their
 * window are swept periodically, and a hard cap evicts the least recently
 * used keys so a flood of unique keys cannot grow the map without limit.
 */

interface Bucket {
  timestamps: number[];
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Upper bound on tracked keys; least recently used keys are evicted first. */
const MAX_TRACKED_KEYS = 10_000;
/** Minimum gap between full sweeps of expired buckets. */
const SWEEP_INTERVAL_MS = 60 * 1000;
const MS_PER_SECOND = 1000;

const buckets = new Map<string, Bucket>();
let lastSweepAt = 0;

function isExpired(bucket: Bucket, now: number): boolean {
  const newest = bucket.timestamps[bucket.timestamps.length - 1];
  return newest === undefined || now - newest >= bucket.windowMs;
}

function sweepExpiredBuckets(now: number): void {
  if (now - lastSweepAt < SWEEP_INTERVAL_MS) return;
  lastSweepAt = now;
  for (const [key, bucket] of buckets) {
    if (isExpired(bucket, now)) buckets.delete(key);
  }
}

/** Map iteration follows insertion order, so the first key is the least recently used. */
function evictLeastRecentlyUsed(): void {
  while (buckets.size >= MAX_TRACKED_KEYS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) return;
    buckets.delete(oldestKey);
  }
}

/** Re-inserts the bucket so it moves to the most-recently-used end of the map. */
function touch(key: string, bucket: Bucket): void {
  buckets.delete(key);
  evictLeastRecentlyUsed();
  buckets.set(key, bucket);
}

/**
 * Records a hit for `key` and reports whether it is within `maxRequests`
 * per sliding `windowMs`. Denied hits are not counted against the window.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  sweepExpiredBuckets(now);

  const existing = buckets.get(key);
  const timestamps = (existing?.timestamps ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / MS_PER_SECOND));
    touch(key, { timestamps, windowMs });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  timestamps.push(now);
  touch(key, { timestamps, windowMs });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSeconds: 0,
  };
}

/** Number of keys currently tracked (exposed for tests and diagnostics). */
export function getTrackedRateLimitKeyCount(): number {
  return buckets.size;
}

/** Clears every bucket. Intended for unit tests only. */
export function resetRateLimits(): void {
  buckets.clear();
  lastSweepAt = 0;
}
