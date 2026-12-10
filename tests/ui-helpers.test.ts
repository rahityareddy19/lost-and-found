import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { formatUnreadCount, isActivePath, notificationsLabel } from "../src/components/navigation";
import { isTheme } from "../src/lib/theme";
import { getErrorDigest } from "../src/components/error-fallback";
import {
  collectFieldErrors,
  findFirstInvalidStep,
  hasErrors,
  pickErrors,
  withoutError,
} from "../src/components/report/report-validation";
import {
  LOST_REPORT_CONFIG,
  toIntakePreviewInput,
  type LostReportForm,
} from "../src/components/report/lost-report-config";
import { lostReportSchema } from "../src/lib/validation";

describe("navigation helpers", () => {
  test("isActivePath matches the exact route and nested routes only", () => {
    assert.equal(isActivePath("/browse", "/browse"), true);
    assert.equal(isActivePath("/report/lost", "/report"), true);
    assert.equal(isActivePath("/reports", "/report"), false, "prefix must end at a segment");
    assert.equal(isActivePath("/dashboard", "/"), false, "home is exact-only");
    assert.equal(isActivePath("/", "/"), true);
    assert.equal(isActivePath("/matches/1", "/matches", true), false);
  });

  test("unread counts are capped and exposed in the accessible name", () => {
    assert.equal(formatUnreadCount(5), "5");
    assert.equal(formatUnreadCount(120), "99+");
    assert.equal(notificationsLabel(0), "Notifications");
    assert.equal(notificationsLabel(3), "Notifications, 3 unread");
  });
});

describe("theme and error helpers", () => {
  test("isTheme only accepts supported themes", () => {
    assert.equal(isTheme("dark"), true);
    assert.equal(isTheme("light"), true);
    assert.equal(isTheme("sepia"), false);
    assert.equal(isTheme(null), false);
  });

  test("getErrorDigest returns only the opaque digest, never the message", () => {
    const err = Object.assign(new Error("db password=hunter2"), { digest: "abc123" });
    assert.equal(getErrorDigest(err), "abc123");
    assert.equal(getErrorDigest(new Error("boom")), undefined);
    assert.equal(getErrorDigest({ digest: 42 }), undefined);
    assert.equal(getErrorDigest("oops"), undefined);
  });
});

describe("report wizard validation", () => {
  const validPayload = {
    title: "Black Sony headphones",
    category: "Electronics",
    description: "Over-ear headphones with a scratch on the left cup",
    dateLost: "2026-12-01",
    campusLocationId: "loc-lib",
    images: [],
  };

  test("runs the server schema so client and server rules cannot drift", () => {
    assert.deepEqual(collectFieldErrors(lostReportSchema, validPayload), {});
    const errors = collectFieldErrors(lostReportSchema, {
      ...validPayload,
      title: "x",
      category: "Spaceships",
      dateLost: "2999-01-01",
    });
    assert.ok(errors.title);
    assert.ok(errors.category);
    assert.match(errors.dateLost ?? "", /future/);
  });

  test("uses labelled messages for over-long fields", () => {
    const errors = collectFieldErrors(lostReportSchema, { ...validPayload, brand: "b".repeat(61) });
    assert.equal(errors.brand, "Brand must be 60 characters or fewer.");
  });

  test("overrides unhelpful messages for pick-from-list controls", () => {
    const errors = collectFieldErrors(lostReportSchema, { ...validPayload, campusLocationId: "" });
    assert.match(errors.campusLocationId ?? "", /campus location/);
  });

  test("pickErrors, hasErrors and withoutError manage per-step errors", () => {
    const errors = { title: "Too short", dateLost: "Required" };
    assert.deepEqual(pickErrors(errors, ["title", "brand"]), { title: "Too short" });
    assert.equal(hasErrors({}), false);
    assert.equal(hasErrors(errors), true);
    assert.deepEqual(withoutError(errors, "title"), { dateLost: "Required" });
    assert.equal(withoutError(errors, "brand"), errors, "unchanged object when field absent");
  });

  test("findFirstInvalidStep jumps to the step that owns the first error", () => {
    assert.equal(findFirstInvalidStep({}, LOST_REPORT_CONFIG.steps), -1);
    assert.equal(findFirstInvalidStep({ dateLost: "Required" }, LOST_REPORT_CONFIG.steps), 1);
    assert.equal(
      findFirstInvalidStep(
        { rewardInfo: "Too long", title: "Too short" },
        LOST_REPORT_CONFIG.steps
      ),
      0
    );
  });

  test("every lost-report step field exists in the server schema", () => {
    const schemaKeys = new Set(Object.keys(lostReportSchema.shape));
    for (const step of LOST_REPORT_CONFIG.steps) {
      for (const field of step.fields) {
        assert.ok(schemaKeys.has(field), `${field} is not a schema field`);
      }
    }
  });

  test("intake preview never sends private notes or contact preferences", () => {
    const form = {
      ...LOST_REPORT_CONFIG.initialForm,
      title: "Wallet",
      privateNotes: "Contains a photo of my dog",
      rewardInfo: "$20",
    } as LostReportForm;
    const preview = toIntakePreviewInput(form);
    const keys = Object.keys(preview);
    assert.equal(preview.title, "Wallet");
    assert.equal(keys.includes("privateNotes"), false);
    assert.equal(keys.includes("rewardInfo"), false);
    assert.equal(keys.includes("preferredContact"), false);
  });
});
