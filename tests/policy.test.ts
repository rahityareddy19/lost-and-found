import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  canViewMatch,
  isAdmin,
  isMatchFinder,
  isMatchOwner,
  isMatchParticipant,
  isStaff,
} from "../src/lib/policy";

const admin = { id: "admin-1", role: "ADMIN" };
const staff = { id: "staff-1", role: "STAFF" };
const owner = { id: "owner-1", role: "STUDENT" };
const finder = { id: "finder-1", role: "STUDENT" };
const stranger = { id: "stranger-1", role: "STUDENT" };

const match = {
  lostReport: { userId: owner.id },
  foundReport: { userId: finder.id },
};

describe("role checks", () => {
  const cases = [
    { user: admin, admin: true, staff: true },
    { user: staff, admin: false, staff: true },
    { user: owner, admin: false, staff: false },
    { user: { id: "x", role: "admin" }, admin: false, staff: false },
    { user: { id: "x", role: "" }, admin: false, staff: false },
  ];

  for (const { user, admin: expectAdmin, staff: expectStaff } of cases) {
    test(`role "${user.role}" -> isAdmin=${expectAdmin}, isStaff=${expectStaff}`, () => {
      assert.equal(isAdmin(user), expectAdmin);
      assert.equal(isStaff(user), expectStaff);
    });
  }

  test("anonymous users are never admin or staff", () => {
    assert.equal(isAdmin(null), false);
    assert.equal(isAdmin(undefined), false);
    assert.equal(isStaff(null), false);
    assert.equal(isStaff(undefined), false);
  });
});

describe("match access", () => {
  const table = [
    { name: "owner", user: owner, participant: true, isOwner: true, isFinder: false, view: true },
    { name: "finder", user: finder, participant: true, isOwner: false, isFinder: true, view: true },
    {
      name: "stranger",
      user: stranger,
      participant: false,
      isOwner: false,
      isFinder: false,
      view: false,
    },
    { name: "staff", user: staff, participant: false, isOwner: false, isFinder: false, view: true },
    { name: "admin", user: admin, participant: false, isOwner: false, isFinder: false, view: true },
  ];

  for (const row of table) {
    test(`${row.name}: participant=${row.participant} owner=${row.isOwner} finder=${row.isFinder} canView=${row.view}`, () => {
      assert.equal(isMatchParticipant(row.user, match), row.participant);
      assert.equal(isMatchOwner(row.user, match), row.isOwner);
      assert.equal(isMatchFinder(row.user, match), row.isFinder);
      assert.equal(canViewMatch(row.user, match), row.view);
    });
  }

  test("a user who filed both sides is owner and finder", () => {
    const selfMatch = { lostReport: { userId: owner.id }, foundReport: { userId: owner.id } };
    assert.equal(isMatchOwner(owner, selfMatch), true);
    assert.equal(isMatchFinder(owner, selfMatch), true);
  });
});
