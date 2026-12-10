import type { ZodType, core } from "zod";
import type { FieldErrors, ReportFormValues, ReportStepConfig } from "./report-types";

/**
 * Client-side step validation for the report wizards.
 *
 * It runs the exact Zod schema the API route uses (`lostReportSchema` /
 * `foundReportSchema`), so the browser can never accept input the server will
 * reject or vice versa. Only the messages are adapted for inline display.
 */

/** Human-readable names for schema fields whose default messages omit them. */
const FIELD_LABELS: Readonly<Record<string, string>> = {
  title: "Title",
  description: "Description",
  brand: "Brand",
  model: "Model",
  color: "Color",
  distinctiveMarks: "Distinctive marks",
  approxValue: "Approximate value",
  privateNotes: "Private ownership notes",
  timeLost: "Approximate time",
  timeFound: "Approximate time",
  locationDetails: "Location detail",
  rewardInfo: "Reward note",
  visibleDetails: "Visible details",
  privateVerification: "Private verification details",
  custodyLocation: "Custody location",
  handoverPreference: "Handover preference",
  images: "Photos",
};

/** Replaces schema messages that make no sense for a pick-from-list control. */
const FIELD_MESSAGE_OVERRIDES: Readonly<Record<string, string>> = {
  campusLocationId: "Please choose a campus location from the list or the map.",
  preferredContact: "Please choose a preferred contact method.",
};

/** Per-parse Zod error map: turns generic "Too big" messages into labelled ones. */
function describeIssue(issue: core.$ZodRawIssue): string | undefined {
  if (issue.code !== "too_big") return undefined;
  const field = String(issue.path?.[0] ?? "");
  const label = FIELD_LABELS[field] ?? "This field";
  const unit = issue.origin === "array" ? "items" : "characters";
  return `${label} must be ${String(issue.maximum)} ${unit} or fewer.`;
}

/**
 * Validates a full request payload against the server schema and returns the
 * first message for each top-level field (in schema order).
 */
export function collectFieldErrors(schema: ZodType, payload: unknown): FieldErrors {
  const result = schema.safeParse(payload, { error: describeIssue });
  if (result.success) return {};

  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "");
    if (!field || errors[field]) continue;
    errors[field] = FIELD_MESSAGE_OVERRIDES[field] ?? issue.message;
  }
  return errors;
}

/** Keeps only the errors that belong to the given fields. */
export function pickErrors(errors: FieldErrors, fields: readonly string[]): FieldErrors {
  const picked: FieldErrors = {};
  for (const field of fields) {
    if (errors[field]) picked[field] = errors[field];
  }
  return picked;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** Returns a copy of `errors` without `field` (or the same object if absent). */
export function withoutError(errors: FieldErrors, field: string): FieldErrors {
  if (!errors[field]) return errors;
  const next = { ...errors };
  delete next[field];
  return next;
}

/** Index of the first step owning an invalid field, or -1 when all steps pass. */
export function findFirstInvalidStep<TForm extends ReportFormValues>(
  errors: FieldErrors,
  steps: ReadonlyArray<ReportStepConfig<TForm>>
): number {
  return steps.findIndex((step) => step.fields.some((field) => Boolean(errors[field])));
}
