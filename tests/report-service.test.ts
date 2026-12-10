import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  byIdOrCode,
  canViewReport,
  hasPrivilegedReportAccess,
  isOpenForResponses,
  parseReportRef,
} from "../src/lib/services/report-visibility";
import {
  buildAttributeCreateInputs,
  buildImageCreateInputs,
} from "../src/lib/services/report-service";
import { toPublicFound, type PublicFoundRow } from "../src/lib/services/report-projections";
import { AGENT_NAMES } from "../src/lib/constants";
import { HttpError } from "../src/lib/errors";

const OWNER = { id: "owner-1", role: "STUDENT" };
const STRANGER = { id: "stranger-1", role: "STUDENT" };
const STAFF = { id: "staff-1", role: "STAFF" };

const approved = { userId: OWNER.id, moderationStatus: "APPROVED", deletedAt: null };
const pending = { ...approved, moderationStatus: "PENDING" };
const hidden = { ...approved, moderationStatus: "HIDDEN" };
const deleted = { ...approved, deletedAt: new Date("2026-12-01T00:00:00Z") };

describe("canViewReport", () => {
  const table: Array<[string, typeof OWNER | null, typeof approved | typeof deleted, boolean]> = [
    ["anonymous / approved", null, approved, true],
    ["anonymous / pending", null, pending, false],
    ["stranger / hidden", STRANGER, hidden, false],
    ["owner / pending", OWNER, pending, true],
    ["owner / hidden", OWNER, hidden, true],
    ["owner / deleted", OWNER, deleted, false],
    ["stranger / deleted", STRANGER, deleted, false],
    ["staff / hidden", STAFF, hidden, true],
    ["staff / deleted", STAFF, deleted, true],
  ];
  for (const [label, viewer, report, expected] of table) {
    test(`${label} -> ${expected ? "visible" : "hidden"}`, () => {
      assert.equal(canViewReport(viewer, report), expected);
    });
  }
});

describe("hasPrivilegedReportAccess", () => {
  test("is limited to the owner and staff", () => {
    assert.equal(hasPrivilegedReportAccess(OWNER, OWNER.id), true);
    assert.equal(hasPrivilegedReportAccess(STAFF, OWNER.id), true);
    assert.equal(hasPrivilegedReportAccess(STRANGER, OWNER.id), false);
    assert.equal(hasPrivilegedReportAccess(null, OWNER.id), false);
    assert.equal(hasPrivilegedReportAccess(undefined, OWNER.id), false);
  });
});

describe("isOpenForResponses", () => {
  test("only OPEN and MATCHED reports accept claims and contact", () => {
    assert.equal(isOpenForResponses({ status: "OPEN" }), true);
    assert.equal(isOpenForResponses({ status: "MATCHED" }), true);
    for (const status of ["IN_RECOVERY", "RESOLVED", "ARCHIVED", "bogus"]) {
      assert.equal(isOpenForResponses({ status }), false, status);
    }
  });
});

describe("report references", () => {
  test("parseReportRef accepts ids and report codes", () => {
    assert.equal(parseReportRef("clx9a8b7c6"), "clx9a8b7c6");
    assert.equal(parseReportRef("LST-4821-K9QZ"), "LST-4821-K9QZ");
  });

  test("parseReportRef answers malformed refs with the same 404 as unknown ones", () => {
    for (const raw of ["", "../admin", "a b", "x".repeat(65), "1;DROP TABLE"]) {
      assert.throws(
        () => parseReportRef(raw),
        (err: unknown) =>
          err instanceof HttpError && err.status === 404 && err.message === "Report not found.",
        JSON.stringify(raw)
      );
    }
  });

  test("byIdOrCode matches either column", () => {
    assert.deepEqual(byIdOrCode("LST-4821-K9QZ"), {
      OR: [{ id: "LST-4821-K9QZ" }, { reportCode: "LST-4821-K9QZ" }],
    });
  });
});

describe("buildAttributeCreateInputs", () => {
  const attributes = [
    { key: "brand", value: "Sony" },
    { key: "engraving", value: "AL", isPrivate: true },
  ];

  test("keeps privacy flags and tags the Intake Agent as the source", () => {
    assert.deepEqual(buildAttributeCreateInputs(attributes), [
      { key: "brand", value: "Sony", isPrivate: false, sourceAgent: AGENT_NAMES.INTAKE },
      { key: "engraving", value: "AL", isPrivate: true, sourceAgent: AGENT_NAMES.INTAKE },
    ]);
  });

  test("forcePublic stores every attribute as public", () => {
    const inputs = buildAttributeCreateInputs(attributes, { forcePublic: true });
    assert.ok(inputs.every((attribute) => attribute.isPrivate === false));
  });
});

describe("buildImageCreateInputs", () => {
  const item = { title: "Sony WH-1000XM5", category: "Electronics", color: "Black", brand: "Sony" };
  const image = {
    url: "/uploads/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c.png",
    fileName: "headphones.png",
    mimeType: "image/png" as const,
    sizeBytes: 2048,
  };

  test("fills AI fields from the Image Agent and stores tags/vector as JSON", () => {
    const [created] = buildImageCreateInputs([image], item);
    assert.ok(created);
    assert.equal(created.url, image.url);
    assert.equal(created.aiColor, "Black");
    assert.equal(created.aiBrand, "Sony");
    assert.ok(Array.isArray(JSON.parse(created.aiTags)));
    const vector = JSON.parse(created.visualVector) as number[];
    assert.equal(vector.length, 16);
  });

  test("keeps analysis already produced at upload time", () => {
    const [created] = buildImageCreateInputs(
      [{ ...image, aiColor: "Midnight Blue", aiTags: ["over-ear"], aiSummary: "From upload" }],
      item
    );
    assert.equal(created?.aiColor, "Midnight Blue");
    assert.deepEqual(JSON.parse(created!.aiTags), ["over-ear"]);
    assert.equal(created?.aiSummary, "From upload");
  });

  test("returns nothing for a report without photos", () => {
    assert.deepEqual(buildImageCreateInputs([], item), []);
  });
});

describe("toPublicFound privacy", () => {
  const row: PublicFoundRow = {
    id: "found-1",
    reportCode: "FND-1234-ABCD",
    title: "Black headphones",
    category: "Electronics",
    description: "Found on the third floor of the library",
    brand: "Sony",
    model: null,
    color: "Black",
    publicAreaLabel: "Central Science Library (North)",
    status: "OPEN",
    moderationStatus: "APPROVED",
    aiSummary: null,
    aiKeywords: '["sony","headphones"]',
    createdAt: new Date("2026-12-09T10:00:00Z"),
    updatedAt: new Date("2026-12-09T10:00:00Z"),
    userId: "finder-1",
    campusLocationId: "loc-lib",
    campusLocation: {
      id: "loc-lib",
      name: "Central Science Library",
      zone: "North",
      mapX: 40,
      mapY: 30,
      latitude: 42.36,
      longitude: -71.09,
      isSafeHub: false,
    },
    images: [],
    deletedAt: null,
    visibleDetails: "Grey case",
    dateFound: new Date("2026-12-09T09:00:00Z"),
    timeFound: null,
    custodyLocation: "Library front desk drawer 3",
    handoverPreference: "Campus safety office",
    canDeliverToSecurity: true,
  };

  test("hides custody and handover details from strangers and anonymous visitors", () => {
    for (const viewer of [null, STRANGER]) {
      const report = toPublicFound(row, { viewer });
      assert.equal(report.custodyLocation, null);
      assert.equal(report.handoverPreference, null);
      assert.equal(report.isOwner, false);
    }
  });

  test("shows handover details to the finder, match participants and staff", () => {
    const finder = { id: "finder-1", role: "STUDENT" };
    for (const access of [
      { viewer: finder },
      { viewer: STRANGER, isMatchParticipant: true },
      { viewer: STAFF },
    ]) {
      const report = toPublicFound(row, access);
      assert.equal(report.custodyLocation, "Library front desk drawer 3");
      assert.equal(report.handoverPreference, "Campus safety office");
    }
    assert.equal(toPublicFound(row, { viewer: finder }).isOwner, true);
  });

  test("never exposes the reporter's user id and parses stored keywords", () => {
    const report = toPublicFound(row, { viewer: null });
    assert.ok(!("userId" in report), "userId is replaced by isOwner");
    assert.deepEqual(report.aiKeywords, ["sony", "headphones"]);
  });
});
