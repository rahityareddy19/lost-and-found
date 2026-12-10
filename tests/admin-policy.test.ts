import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  assertInInstitution,
  assertUserUpdateAllowed,
  removesActiveAdmin,
  scopeInstitutionId,
} from "../src/lib/admin/policy";
import { HttpError } from "../src/lib/errors";

function expectHttpError(status: number) {
  return (err: unknown) => err instanceof HttpError && err.status === status;
}

describe("institution scoping", () => {
  const scoped = { id: "staff-1", institutionId: "inst-a" };
  const campusWide = { id: "admin-1", institutionId: null };

  test("scopeInstitutionId returns the actor's institution or null", () => {
    assert.equal(scopeInstitutionId(scoped), "inst-a");
    assert.equal(scopeInstitutionId(campusWide), null);
  });

  test("scoped staff may act on their own institution's data", () => {
    assert.doesNotThrow(() => assertInInstitution(scoped, ["inst-a"]));
    assert.doesNotThrow(() => assertInInstitution(scoped, ["inst-b", "inst-a"]));
  });

  test("scoped staff get a 404 (not 403) for another institution's data", () => {
    assert.throws(() => assertInInstitution(scoped, ["inst-b"]), expectHttpError(404));
    assert.throws(() => assertInInstitution(scoped, [null, undefined]), expectHttpError(404));
    assert.throws(() => assertInInstitution(scoped, []), expectHttpError(404));
  });

  test("campus-wide accounts are not restricted", () => {
    assert.doesNotThrow(() => assertInInstitution(campusWide, ["inst-b"]));
  });
});

describe("removesActiveAdmin", () => {
  const activeAdmin = { id: "u1", role: "ADMIN", isSuspended: false };

  test("detects demotion and suspension of an active admin", () => {
    assert.equal(removesActiveAdmin(activeAdmin, { role: "STAFF" }), true);
    assert.equal(removesActiveAdmin(activeAdmin, { isSuspended: true }), true);
  });

  test("ignores no-op changes and non-admin targets", () => {
    assert.equal(removesActiveAdmin(activeAdmin, { role: "ADMIN" }), false);
    assert.equal(removesActiveAdmin(activeAdmin, { isSuspended: false }), false);
    assert.equal(removesActiveAdmin({ ...activeAdmin, role: "STAFF" }, { role: "STUDENT" }), false);
    assert.equal(
      removesActiveAdmin({ ...activeAdmin, isSuspended: true }, { role: "STUDENT" }),
      false
    );
  });
});

describe("assertUserUpdateAllowed", () => {
  const target = { id: "u2", role: "ADMIN", isSuspended: false };

  test("rejects an empty patch with 400", () => {
    assert.throws(
      () => assertUserUpdateAllowed({ actorId: "u1", target, patch: {}, activeAdminCount: 3 }),
      expectHttpError(400)
    );
  });

  test("forbids admins from changing their own role or suspension", () => {
    assert.throws(
      () =>
        assertUserUpdateAllowed({
          actorId: target.id,
          target,
          patch: { role: "STUDENT" },
          activeAdminCount: 3,
        }),
      expectHttpError(403)
    );
  });

  test("refuses to remove the last active admin with 409", () => {
    assert.throws(
      () =>
        assertUserUpdateAllowed({
          actorId: "u1",
          target,
          patch: { isSuspended: true },
          activeAdminCount: 1,
        }),
      expectHttpError(409)
    );
  });

  test("allows demoting an admin while others remain", () => {
    assert.doesNotThrow(() =>
      assertUserUpdateAllowed({
        actorId: "u1",
        target,
        patch: { role: "STAFF" },
        activeAdminCount: 2,
      })
    );
  });

  test("allows promoting a student", () => {
    assert.doesNotThrow(() =>
      assertUserUpdateAllowed({
        actorId: "u1",
        target: { id: "u3", role: "STUDENT", isSuspended: false },
        patch: { role: "STAFF" },
        activeAdminCount: 1,
      })
    );
  });
});
