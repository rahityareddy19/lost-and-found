import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  CSV_FORMULA_TRIGGERS,
  escapeCsvCell,
  neutralizeFormula,
  toCsv,
} from "../src/lib/admin/csv";

describe("neutralizeFormula (CSV/formula injection)", () => {
  for (const trigger of CSV_FORMULA_TRIGGERS) {
    test(`prefixes cells starting with ${JSON.stringify(trigger)}`, () => {
      const payload = `${trigger}HYPERLINK("https://evil.example","click")`;
      assert.equal(neutralizeFormula(payload), `'${payload}`);
    });
  }

  test("leaves ordinary text untouched", () => {
    assert.equal(neutralizeFormula("MacBook Pro 14"), "MacBook Pro 14");
    assert.equal(neutralizeFormula("a=b"), "a=b", "only a leading trigger is dangerous");
    assert.equal(neutralizeFormula(""), "");
  });
});

describe("escapeCsvCell", () => {
  test("always quotes and doubles embedded quotes (RFC 4180)", () => {
    assert.equal(escapeCsvCell('14" laptop'), '"14"" laptop"');
    assert.equal(escapeCsvCell("plain"), '"plain"');
  });

  test("keeps commas and newlines inside the quoted cell", () => {
    assert.equal(escapeCsvCell("Library, floor 3\nquiet pod"), '"Library, floor 3\nquiet pod"');
  });

  test("neutralises formula payloads in strings", () => {
    assert.equal(escapeCsvCell("=1+1"), '"\'=1+1"');
    assert.equal(escapeCsvCell("@SUM(A1:A9)"), '"\'@SUM(A1:A9)"');
  });

  test("emits numbers and booleans as data, including negatives", () => {
    assert.equal(escapeCsvCell(-42), '"-42"');
    assert.equal(escapeCsvCell(87.5), '"87.5"');
    assert.equal(escapeCsvCell(true), '"true"');
  });

  test("serialises dates as ISO-8601 and blanks null/undefined", () => {
    assert.equal(escapeCsvCell(new Date("2026-12-10T12:00:00Z")), '"2026-12-10T12:00:00.000Z"');
    assert.equal(escapeCsvCell(null), '""');
    assert.equal(escapeCsvCell(undefined), '""');
  });
});

describe("toCsv", () => {
  test("joins cells with commas and rows with CRLF", () => {
    const csv = toCsv([
      ["Code", "Title", "Score"],
      ["LST-1001-AB12", "Wallet, brown", 91],
    ]);
    assert.equal(csv, '"Code","Title","Score"\r\n"LST-1001-AB12","Wallet, brown","91"');
  });

  test("returns an empty document for no rows", () => {
    assert.equal(toCsv([]), "");
  });
});
