import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Small isomorphic helpers. This module is imported by client components as
 * well as route handlers, so it must not depend on Node-only built-ins.
 */

/** Mean Earth radius (IUGG) in metres, used by the haversine formula. */
export const EARTH_RADIUS_METERS = 6_371_000;

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
/** Beyond this many days, relative times switch to an absolute date. */
const RELATIVE_TIME_MAX_DAYS = 30;
const DISPLAY_LOCALE = "en-US";
const DISPLAY_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

/** Prefixes of human-readable codes: lost report, found report, recovery case. */
export const REPORT_CODE_PREFIXES = ["LST", "FND", "REC"] as const;
export type ReportCodePrefix = (typeof REPORT_CODE_PREFIXES)[number];

const REPORT_CODE_NUMBER_MIN = 1000;
const REPORT_CODE_NUMBER_SPAN = 9000; // yields 1000-9999
const REPORT_CODE_SUFFIX_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const REPORT_CODE_SUFFIX_LENGTH = 4;
const UINT32_RANGE = 2 ** 32;

/** Merges Tailwind class names, letting later utilities override earlier ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

function toDate(dateInput: Date | string): Date {
  return typeof dateInput === "string" ? new Date(dateInput) : dateInput;
}

/** Human-friendly "5m ago" style label; falls back to a date after 30 days. */
export function formatRelativeTime(dateInput: Date | string): string {
  const date = toDate(dateInput);
  const diffMins = Math.floor((Date.now() - date.getTime()) / MS_PER_MINUTE);
  if (diffMins < 1) return "Just now";
  if (diffMins < MINUTES_PER_HOUR) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / MINUTES_PER_HOUR);
  if (diffHours < HOURS_PER_DAY) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / HOURS_PER_DAY);
  if (diffDays < RELATIVE_TIME_MAX_DAYS) return `${diffDays}d ago`;
  return date.toLocaleDateString(DISPLAY_LOCALE, DISPLAY_DATE_FORMAT);
}

/** Formats a date as e.g. "Mar 4, 2026". */
export function formatDateTime(dateInput: Date | string): string {
  return toDate(dateInput).toLocaleDateString(DISPLAY_LOCALE, DISPLAY_DATE_FORMAT);
}

/**
 * Cryptographically secure, unbiased integer in `[0, maxExclusive)`.
 *
 * Uses the Web Crypto API (global in Node 20+ and every browser) rather than
 * `node:crypto` so this module stays safe to import from client components.
 * Rejection sampling removes the modulo bias of a plain `value % max`.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError("maxExclusive must be an integer between 1 and 2^32");
  }
  const unbiasedLimit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= unbiasedLimit);
  return value % maxExclusive;
}

/**
 * Generates a public, hard-to-guess report code such as `LST-4821-K9QZ`
 * using a cryptographically secure random source.
 */
export function generateReportCode(prefix: ReportCodePrefix): string {
  const number = REPORT_CODE_NUMBER_MIN + secureRandomInt(REPORT_CODE_NUMBER_SPAN);
  let suffix = "";
  for (let i = 0; i < REPORT_CODE_SUFFIX_LENGTH; i += 1) {
    suffix += REPORT_CODE_SUFFIX_ALPHABET[secureRandomInt(REPORT_CODE_SUFFIX_ALPHABET.length)];
  }
  return `${prefix}-${number}-${suffix}`;
}

/** Parses JSON stored in a text column, returning `fallback` when absent or malformed. */
export function safeJsonParse<T>(input: string | null | undefined, fallback: T): T {
  if (!input) return fallback;
  try {
    return JSON.parse(input) as T;
  } catch {
    return fallback;
  }
}

function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Great-circle distance in metres between two WGS84 coordinates (haversine formula). */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = degreesToRadians(lat2 - lat1);
  const dLon = degreesToRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(degreesToRadians(lat1)) * Math.cos(degreesToRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
