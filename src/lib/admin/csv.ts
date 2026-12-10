/**
 * Pure CSV helpers for staff exports. No I/O, so they are unit-testable.
 *
 * Report titles, brands and reporter names are user-controlled. When a CSV is
 * opened in Excel, LibreOffice or Google Sheets, a cell that begins with one of
 * the characters below is evaluated as a formula ("CSV/formula injection",
 * OWASP). Prefixing such cells with a single quote forces them to be treated
 * as plain text without altering what the reader sees.
 */
export const CSV_FORMULA_TRIGGERS: readonly string[] = ["=", "+", "-", "@", "\t", "\r"];

/** Values accepted in a CSV cell. */
export type CsvValue = string | number | boolean | Date | null | undefined;

/** Neutralises spreadsheet formula triggers by prefixing a single quote. */
export function neutralizeFormula(value: string): string {
  return CSV_FORMULA_TRIGGERS.some((trigger) => value.startsWith(trigger)) ? `'${value}` : value;
}

function stringifyCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

/**
 * Escapes one CSV cell per RFC 4180: always quoted, embedded quotes doubled,
 * and formula-trigger prefixes neutralised. Numbers and booleans are emitted
 * as-is (a negative number is data, not a formula).
 */
export function escapeCsvCell(value: CsvValue): string {
  const text = stringifyCsvValue(value);
  const safe = typeof value === "string" ? neutralizeFormula(text) : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Serialises rows into a CSV document using CRLF line endings (RFC 4180). */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<CsvValue>>): string {
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}
