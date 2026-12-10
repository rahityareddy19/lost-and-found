import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  flagReportSchema,
  foundReportSchema,
  idSchema,
  loginSchema,
  lostReportSchema,
  matchWeightsSchema,
  messageSchema,
  passwordSchema,
  recoveryUpdateSchema,
  safeImageUrlSchema,
  signupSchema,
  verificationSubmitSchema,
} from "../src/lib/validation";
import { DEFAULT_MATCH_WEIGHTS } from "../src/lib/agents/types";
import { DAY_MS } from "./helpers/clock";

const UPLOAD_UUID = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c";

function isoDaysFromNow(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

function firstIssue(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message ?? "";
}

describe("passwordSchema", () => {
  test("accepts a password with letters and digits within 8-72 characters", () => {
    assert.equal(passwordSchema.safeParse("campus2026").success, true);
    assert.equal(passwordSchema.safeParse(`a1${"x".repeat(70)}`).success, true);
  });

  const rejected: Array<[string, string, RegExp]> = [
    ["too short", "abc123", /at least 8/],
    ["no digit", "onlyletters", /number/],
    ["no letter", "1234567890", /letter/],
    ["longer than bcrypt's 72-byte limit", `a1${"x".repeat(71)}`, /72/],
  ];
  for (const [label, value, message] of rejected) {
    test(`rejects a password that is ${label}`, () => {
      const result = passwordSchema.safeParse(value);
      assert.equal(result.success, false);
      assert.match(firstIssue(result), message);
    });
  }
});

describe("signupSchema", () => {
  const valid = {
    name: "Ada Lovelace",
    email: "ada@campus.edu",
    password: "analytical1",
    institutionId: "inst_demo-1",
  };

  test("normalises email to trimmed lower case", () => {
    const parsed = signupSchema.parse({ ...valid, email: "  Ada.Lovelace@Campus.EDU " });
    assert.equal(parsed.email, "ada.lovelace@campus.edu");
  });

  test("rejects malformed emails", () => {
    assert.equal(signupSchema.safeParse({ ...valid, email: "not-an-email" }).success, false);
  });

  test("enforces the password policy", () => {
    assert.equal(signupSchema.safeParse({ ...valid, password: "short" }).success, false);
  });

  test("rejects institution ids with path or injection characters", () => {
    assert.equal(signupSchema.safeParse({ ...valid, institutionId: "../admin" }).success, false);
  });

  test("allows an optional phone number with common punctuation only", () => {
    assert.equal(signupSchema.safeParse({ ...valid, phone: "+1 (617) 555-0100" }).success, true);
    assert.equal(signupSchema.safeParse({ ...valid, phone: "" }).success, true);
    assert.equal(signupSchema.safeParse({ ...valid, phone: "call<script>" }).success, false);
  });
});

describe("loginSchema", () => {
  test("normalises email and requires a password", () => {
    const parsed = loginSchema.parse({ email: " USER@Campus.edu ", password: "x" });
    assert.equal(parsed.email, "user@campus.edu");
    assert.equal(loginSchema.safeParse({ email: "user@campus.edu", password: "" }).success, false);
  });

  test("caps password length to bound bcrypt work", () => {
    const result = loginSchema.safeParse({ email: "user@campus.edu", password: "x".repeat(73) });
    assert.equal(result.success, false);
  });
});

describe("idSchema", () => {
  test("accepts cuid-like identifiers and report codes", () => {
    assert.equal(idSchema.safeParse("clx9a8b7c6d5e4f3").success, true);
    assert.equal(idSchema.safeParse("LST-4821-AB12").success, true);
  });

  test("rejects empty, oversized or unsafe identifiers", () => {
    for (const value of ["", "   ", "a".repeat(65), "../etc/passwd", "id with spaces", "id;drop"]) {
      assert.equal(idSchema.safeParse(value).success, false, `expected "${value}" to be rejected`);
    }
  });
});

describe("safeImageUrlSchema", () => {
  const accepted = [
    `/uploads/${UPLOAD_UUID}.png`,
    `/uploads/${UPLOAD_UUID}.jpg`,
    `/uploads/${UPLOAD_UUID}.webp`,
    "/demo-items/x.svg",
    "/demo-items/macbook-pro.svg",
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
    "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
  ];
  for (const url of accepted) {
    test(`accepts ${url.slice(0, 48)}`, () => {
      assert.equal(safeImageUrlSchema.safeParse(url).success, true);
    });
  }

  const rejected = [
    "javascript:alert(1)",
    "https://evil.example/tracker.png",
    "//evil.example/x.png",
    "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+",
    "data:text/html;base64,PHNjcmlwdD4=",
    `/uploads/${UPLOAD_UUID}.svg`,
    "/uploads/../../etc/passwd",
    "/uploads/not-a-uuid.png",
    "/demo-items/x.svg\n<script>",
    "/demo-items/../secrets.svg",
    "",
  ];
  for (const url of rejected) {
    test(`rejects ${JSON.stringify(url.slice(0, 48))}`, () => {
      assert.equal(safeImageUrlSchema.safeParse(url).success, false);
    });
  }
});

describe("lostReportSchema", () => {
  const valid = {
    title: "Black Sony headphones",
    category: "Electronics",
    description: "WH-1000XM5 in a grey case, left on the third floor of the library.",
    dateLost: isoDaysFromNow(-1),
    campusLocationId: "loc-lib",
  };

  test("accepts a minimal valid report and applies defaults", () => {
    const parsed = lostReportSchema.parse(valid);
    assert.equal(parsed.preferredContact, "IN_APP");
    assert.equal(parsed.shareContactConsent, false);
    assert.deepEqual(parsed.images, []);
  });

  test("rejects categories outside the fixed list", () => {
    const result = lostReportSchema.safeParse({ ...valid, category: "Weapons" });
    assert.equal(result.success, false);
    assert.match(firstIssue(result), /valid category/);
  });

  test("rejects a date in the future", () => {
    const result = lostReportSchema.safeParse({ ...valid, dateLost: isoDaysFromNow(3) });
    assert.equal(result.success, false);
    assert.match(firstIssue(result), /cannot be in the future/);
  });

  test("rejects an unparseable date", () => {
    const result = lostReportSchema.safeParse({ ...valid, dateLost: "yesterday-ish" });
    assert.equal(result.success, false);
    assert.match(firstIssue(result), /valid date/);
  });

  test("accepts a plain calendar date for today", () => {
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(lostReportSchema.safeParse({ ...valid, dateLost: today }).success, true);
  });

  test("requires a meaningful description", () => {
    assert.equal(lostReportSchema.safeParse({ ...valid, description: "short" }).success, false);
  });

  test("only accepts safe image URLs and at most five images", () => {
    const image = {
      url: `/uploads/${UPLOAD_UUID}.png`,
      fileName: "headphones.png",
      mimeType: "image/png",
      sizeBytes: 2048,
    };
    assert.equal(lostReportSchema.safeParse({ ...valid, images: [image] }).success, true);
    assert.equal(
      lostReportSchema.safeParse({ ...valid, images: [{ ...image, url: "javascript:alert(1)" }] })
        .success,
      false
    );
    assert.equal(
      lostReportSchema.safeParse({ ...valid, images: Array.from({ length: 6 }, () => image) })
        .success,
      false
    );
  });
});

describe("foundReportSchema", () => {
  const valid = {
    title: "Teal water bottle",
    category: "Water Bottles & Gear",
    description: "Hydro Flask found on the bleachers next to the running track.",
    privateVerification: "Climbing gym sticker on the base",
    dateFound: isoDaysFromNow(0),
    campusLocationId: "loc-rec",
    custodyLocation: "Rec center front desk",
    handoverPreference: "Campus safety office",
  };

  test("accepts a valid found report", () => {
    const parsed = foundReportSchema.parse(valid);
    assert.equal(parsed.canDeliverToSecurity, true);
  });

  test("requires private verification details for ownership checks", () => {
    assert.equal(
      foundReportSchema.safeParse({ ...valid, privateVerification: "red" }).success,
      false
    );
  });

  test("rejects a future found date", () => {
    assert.equal(
      foundReportSchema.safeParse({ ...valid, dateFound: isoDaysFromNow(5) }).success,
      false
    );
  });

  test("requires custody and handover details", () => {
    assert.equal(foundReportSchema.safeParse({ ...valid, custodyLocation: "" }).success, false);
    assert.equal(foundReportSchema.safeParse({ ...valid, handoverPreference: "" }).success, false);
  });
});

describe("matchWeightsSchema", () => {
  test("accepts the default weights", () => {
    assert.equal(matchWeightsSchema.safeParse(DEFAULT_MATCH_WEIGHTS).success, true);
  });

  test("rejects all-zero weights", () => {
    const zero = Object.fromEntries(Object.keys(DEFAULT_MATCH_WEIGHTS).map((k) => [k, 0]));
    const result = matchWeightsSchema.safeParse(zero);
    assert.equal(result.success, false);
    assert.match(firstIssue(result), /greater than zero/);
  });

  test("rejects weights outside 0-100", () => {
    assert.equal(
      matchWeightsSchema.safeParse({ ...DEFAULT_MATCH_WEIGHTS, image: 101 }).success,
      false
    );
    assert.equal(
      matchWeightsSchema.safeParse({ ...DEFAULT_MATCH_WEIGHTS, time: -1 }).success,
      false
    );
  });

  test("rejects a missing weight", () => {
    const partial: Partial<typeof DEFAULT_MATCH_WEIGHTS> = { ...DEFAULT_MATCH_WEIGHTS };
    delete partial.image;
    assert.equal(matchWeightsSchema.safeParse(partial).success, false);
  });
});

describe("messageSchema", () => {
  test("trims the message body", () => {
    assert.equal(messageSchema.parse({ body: "  See you at 3pm  " }).body, "See you at 3pm");
  });

  test("rejects empty and whitespace-only messages", () => {
    assert.equal(messageSchema.safeParse({ body: "" }).success, false);
    assert.equal(messageSchema.safeParse({ body: "    " }).success, false);
  });

  test("allows up to 1200 characters", () => {
    assert.equal(messageSchema.safeParse({ body: "x".repeat(1200) }).success, true);
    const tooLong = messageSchema.safeParse({ body: "x".repeat(1201) });
    assert.equal(tooLong.success, false);
    assert.match(firstIssue(tooLong), /1200/);
  });
});

describe("other request schemas", () => {
  test("verification submissions need at least one non-empty answer", () => {
    assert.equal(verificationSubmitSchema.safeParse({ answers: [] }).success, false);
    assert.equal(
      verificationSubmitSchema.safeParse({ answers: [{ questionId: "q1", answer: " " }] }).success,
      false
    );
    assert.equal(
      verificationSubmitSchema.safeParse({ answers: [{ questionId: "q1", answer: "Fox sticker" }] })
        .success,
      true
    );
  });

  test("recovery updates bound the rating and require safe proof images", () => {
    assert.equal(recoveryUpdateSchema.safeParse({ rating: 5 }).success, true);
    assert.equal(recoveryUpdateSchema.safeParse({ rating: 0 }).success, false);
    assert.equal(recoveryUpdateSchema.safeParse({ rating: 6 }).success, false);
    assert.equal(recoveryUpdateSchema.safeParse({ stage: "TELEPORTED" }).success, false);
    assert.equal(
      recoveryUpdateSchema.safeParse({ proofImageUrl: "https://evil.example/p.png" }).success,
      false
    );
  });

  test("flags must target a LOST or FOUND report with a reason", () => {
    const flag = { reportType: "LOST", reportId: "rep_1", reason: "Looks like spam" };
    assert.equal(flagReportSchema.safeParse(flag).success, true);
    assert.equal(flagReportSchema.safeParse({ ...flag, reportType: "USER" }).success, false);
    assert.equal(flagReportSchema.safeParse({ ...flag, reason: "x" }).success, false);
  });
});
