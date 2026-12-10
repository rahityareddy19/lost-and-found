import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  canActorPerformMatchAction,
  canAttemptVerification,
  canOpenConversationForMatch,
  completesRecovery,
  deriveRecoveryStage,
  getLifecycleActor,
  getMatchStatusAfterVerification,
  getNextMatchStatus,
  isOwnershipVerified,
  isRecoveryStage,
  isTerminalMatchStatus,
  planRecoveryUpdate,
  recoveryStageIndex,
  type LifecycleActor,
  type RecoveryFacts,
  type RecoveryUpdateInput,
} from "../src/lib/state-machines";
import {
  MATCH_ACTION,
  MATCH_STATUS,
  RECOVERY_STAGE,
  RECOVERY_STAGES,
  VERIFICATION_OUTCOME,
  type MatchAction,
  type MatchStatus,
} from "../src/lib/constants";

const OWNER: LifecycleActor = { isOwner: true, isFinder: false, isStaff: false };
const FINDER: LifecycleActor = { isOwner: false, isFinder: true, isStaff: false };
const STRANGER: LifecycleActor = { isOwner: false, isFinder: false, isStaff: false };
const STAFF: LifecycleActor = { isOwner: false, isFinder: false, isStaff: true };

const { PENDING, CONFIRMED, REJECTED, VERIFYING, VERIFIED, MANUAL_REVIEW, RECOVERED } =
  MATCH_STATUS;

describe("getLifecycleActor", () => {
  const match = { lostReport: { userId: "owner" }, foundReport: { userId: "finder" } };

  test("derives the caller's relationship to a match", () => {
    assert.deepEqual(getLifecycleActor({ id: "owner", role: "STUDENT" }, match), OWNER);
    assert.deepEqual(getLifecycleActor({ id: "finder", role: "STUDENT" }, match), FINDER);
    assert.deepEqual(getLifecycleActor({ id: "x", role: "STUDENT" }, match), STRANGER);
    assert.deepEqual(getLifecycleActor({ id: "x", role: "STAFF" }, match), STAFF);
  });
});

describe("match status machine", () => {
  const transitions: Array<[MatchStatus | string, MatchAction, MatchStatus | null]> = [
    [PENDING, MATCH_ACTION.CONFIRM, CONFIRMED],
    [CONFIRMED, MATCH_ACTION.CONFIRM, null],
    [VERIFIED, MATCH_ACTION.CONFIRM, null],
    [PENDING, MATCH_ACTION.REJECT, REJECTED],
    [VERIFIED, MATCH_ACTION.REJECT, REJECTED],
    [MANUAL_REVIEW, MATCH_ACTION.REJECT, REJECTED],
    [REJECTED, MATCH_ACTION.REJECT, null],
    [RECOVERED, MATCH_ACTION.REJECT, null],
    [PENDING, MATCH_ACTION.START_VERIFICATION, VERIFYING],
    [CONFIRMED, MATCH_ACTION.START_VERIFICATION, VERIFYING],
    [VERIFYING, MATCH_ACTION.START_VERIFICATION, VERIFYING],
    [MANUAL_REVIEW, MATCH_ACTION.START_VERIFICATION, null],
    [VERIFIED, MATCH_ACTION.START_VERIFICATION, null],
    [VERIFIED, MATCH_ACTION.START_RECOVERY, VERIFIED],
    [PENDING, MATCH_ACTION.START_RECOVERY, null],
    [VERIFYING, MATCH_ACTION.START_RECOVERY, null],
    ["NOT_A_STATUS", MATCH_ACTION.CONFIRM, null],
  ];

  for (const [from, action, expected] of transitions) {
    test(`${from} --${action}--> ${expected ?? "refused"}`, () => {
      assert.equal(getNextMatchStatus(from, action), expected);
    });
  }

  test("REJECTED and RECOVERED are terminal", () => {
    assert.equal(isTerminalMatchStatus(REJECTED), true);
    assert.equal(isTerminalMatchStatus(RECOVERED), true);
    for (const status of [PENDING, CONFIRMED, VERIFYING, VERIFIED, MANUAL_REVIEW]) {
      assert.equal(isTerminalMatchStatus(status), false, status);
    }
  });
});

describe("match action permissions", () => {
  test("only the owner (or staff) confirms or starts verification", () => {
    for (const action of [MATCH_ACTION.CONFIRM, MATCH_ACTION.START_VERIFICATION]) {
      assert.equal(canActorPerformMatchAction(OWNER, action), true);
      assert.equal(canActorPerformMatchAction(FINDER, action), false);
      assert.equal(canActorPerformMatchAction(STRANGER, action), false);
      assert.equal(canActorPerformMatchAction(STAFF, action), true);
    }
  });

  test("either participant may reject or open recovery; strangers may not", () => {
    for (const action of [MATCH_ACTION.REJECT, MATCH_ACTION.START_RECOVERY]) {
      assert.equal(canActorPerformMatchAction(OWNER, action), true);
      assert.equal(canActorPerformMatchAction(FINDER, action), true);
      assert.equal(canActorPerformMatchAction(STRANGER, action), false);
      assert.equal(canActorPerformMatchAction(STAFF, action), true);
    }
  });
});

describe("ownership verification", () => {
  test("attempts are accepted only before a decision is reached", () => {
    for (const status of [PENDING, CONFIRMED, VERIFYING, MANUAL_REVIEW]) {
      assert.equal(canAttemptVerification(status), true, status);
    }
    for (const status of [VERIFIED, REJECTED, RECOVERED, "BOGUS"]) {
      assert.equal(canAttemptVerification(status), false, status);
    }
  });

  const outcomes: Array<[MatchStatus, keyof typeof VERIFICATION_OUTCOME, MatchStatus]> = [
    [PENDING, "VERIFIED", VERIFIED],
    [CONFIRMED, "NEEDS_MANUAL_REVIEW", MANUAL_REVIEW],
    [VERIFYING, "NOT_VERIFIED", VERIFYING],
    [MANUAL_REVIEW, "NOT_VERIFIED", MANUAL_REVIEW],
    [MANUAL_REVIEW, "VERIFIED", VERIFIED],
    [VERIFIED, "NOT_VERIFIED", VERIFIED],
    [REJECTED, "VERIFIED", REJECTED],
    [RECOVERED, "NOT_VERIFIED", RECOVERED],
  ];
  for (const [current, outcome, expected] of outcomes) {
    test(`${current} + ${outcome} -> ${expected}`, () => {
      assert.equal(
        getMatchStatusAfterVerification(current, VERIFICATION_OUTCOME[outcome]),
        expected
      );
    });
  }
});

describe("conversations", () => {
  test("cannot be opened for unreviewed or rejected matches", () => {
    assert.equal(canOpenConversationForMatch(PENDING), false);
    assert.equal(canOpenConversationForMatch(REJECTED), false);
    for (const status of [CONFIRMED, VERIFYING, MANUAL_REVIEW, VERIFIED, RECOVERED]) {
      assert.equal(canOpenConversationForMatch(status), true, status);
    }
  });
});

describe("recovery stages", () => {
  test("are ordered from identification to closure", () => {
    RECOVERY_STAGES.forEach((stage, index) => assert.equal(recoveryStageIndex(stage), index));
    assert.equal(isRecoveryStage("HANDOVER_ARRANGED"), true);
    assert.equal(isRecoveryStage("TELEPORTED"), false);
  });

  test("ownership counts as verified from the match status or a later stage", () => {
    assert.equal(isOwnershipVerified(VERIFIED, RECOVERY_STAGE.MATCH_IDENTIFIED), true);
    assert.equal(isOwnershipVerified(RECOVERED, RECOVERY_STAGE.MATCH_IDENTIFIED), true);
    assert.equal(isOwnershipVerified(VERIFYING, RECOVERY_STAGE.OWNERSHIP_VERIFIED), true);
    assert.equal(isOwnershipVerified(VERIFYING, RECOVERY_STAGE.VERIFICATION_PENDING), false);
  });

  const facts = (overrides: Partial<RecoveryFacts> = {}): RecoveryFacts => ({
    ownershipVerified: true,
    handoverScheduled: false,
    ownerConfirmed: false,
    finderConfirmed: false,
    closeRequested: false,
    ...overrides,
  });

  test("deriveRecoveryStage advances only as far as the facts justify", () => {
    const from = RECOVERY_STAGE.MATCH_IDENTIFIED;
    assert.equal(
      deriveRecoveryStage(from, facts({ ownershipVerified: false })),
      RECOVERY_STAGE.MATCH_IDENTIFIED
    );
    assert.equal(deriveRecoveryStage(from, facts()), RECOVERY_STAGE.OWNERSHIP_VERIFIED);
    assert.equal(
      deriveRecoveryStage(from, facts({ handoverScheduled: true })),
      RECOVERY_STAGE.HANDOVER_ARRANGED
    );
    assert.equal(
      deriveRecoveryStage(from, facts({ handoverScheduled: true, ownerConfirmed: true })),
      RECOVERY_STAGE.HANDOVER_ARRANGED,
      "one confirmation is not enough"
    );
    assert.equal(
      deriveRecoveryStage(from, facts({ ownerConfirmed: true, finderConfirmed: true })),
      RECOVERY_STAGE.ITEM_RETURNED
    );
    assert.equal(
      deriveRecoveryStage(
        from,
        facts({ ownerConfirmed: true, finderConfirmed: true, closeRequested: true })
      ),
      RECOVERY_STAGE.CASE_CLOSED
    );
  });

  test("deriveRecoveryStage never moves backwards", () => {
    assert.equal(
      deriveRecoveryStage(RECOVERY_STAGE.ITEM_RETURNED, facts({ ownershipVerified: false })),
      RECOVERY_STAGE.ITEM_RETURNED
    );
  });

  test("completesRecovery fires only when crossing into ITEM_RETURNED", () => {
    assert.equal(
      completesRecovery(RECOVERY_STAGE.HANDOVER_ARRANGED, RECOVERY_STAGE.ITEM_RETURNED),
      true
    );
    assert.equal(
      completesRecovery(RECOVERY_STAGE.OWNERSHIP_VERIFIED, RECOVERY_STAGE.CASE_CLOSED),
      true
    );
    assert.equal(
      completesRecovery(RECOVERY_STAGE.ITEM_RETURNED, RECOVERY_STAGE.CASE_CLOSED),
      false
    );
    assert.equal(
      completesRecovery(RECOVERY_STAGE.MATCH_IDENTIFIED, RECOVERY_STAGE.HANDOVER_ARRANGED),
      false
    );
  });
});

describe("planRecoveryUpdate", () => {
  function plan(overrides: Partial<RecoveryUpdateInput> = {}) {
    const base: RecoveryUpdateInput = {
      currentStage: RECOVERY_STAGE.OWNERSHIP_VERIFIED,
      matchStatus: VERIFIED,
      actor: OWNER,
      request: { changesHandover: false, confirmsHandover: false, setsRating: false },
      next: { ownerConfirmed: false, finderConfirmed: false, handoverScheduled: false },
    };
    return planRecoveryUpdate({
      ...base,
      ...overrides,
      request: { ...base.request, ...overrides.request },
      next: { ...base.next, ...overrides.next },
    });
  }

  function assertDenied(
    decision: ReturnType<typeof planRecoveryUpdate>,
    kind: "forbidden" | "conflict",
    reason?: RegExp
  ) {
    assert.equal(decision.allowed, false);
    if (decision.allowed) return;
    assert.equal(decision.kind, kind);
    if (reason) assert.match(decision.reason, reason);
  }

  test("arranging a handover after verification moves to HANDOVER_ARRANGED", () => {
    const decision = plan({
      request: { changesHandover: true, confirmsHandover: false, setsRating: false },
      next: { ownerConfirmed: false, finderConfirmed: false, handoverScheduled: true },
    });
    assert.deepEqual(decision, {
      allowed: true,
      stage: RECOVERY_STAGE.HANDOVER_ARRANGED,
      staffOverride: false,
    });
  });

  test("the owner's rating after both confirmations closes the case", () => {
    const decision = plan({
      currentStage: RECOVERY_STAGE.ITEM_RETURNED,
      request: { changesHandover: false, confirmsHandover: false, setsRating: true },
      next: { ownerConfirmed: true, finderConfirmed: true, handoverScheduled: true },
    });
    assert.deepEqual(decision, {
      allowed: true,
      stage: RECOVERY_STAGE.CASE_CLOSED,
      staffOverride: false,
    });
  });

  test("only the owner may rate the recovery", () => {
    assertDenied(
      plan({
        actor: FINDER,
        request: { changesHandover: false, confirmsHandover: false, setsRating: true },
      }),
      "forbidden",
      /owner/
    );
  });

  test("staff who are not participants cannot confirm a handover", () => {
    assertDenied(
      plan({
        actor: STAFF,
        request: { changesHandover: false, confirmsHandover: true, setsRating: false },
      }),
      "forbidden"
    );
  });

  test("non-participant staff may set any stage as a manual override", () => {
    const decision = plan({
      actor: STAFF,
      currentStage: RECOVERY_STAGE.HANDOVER_ARRANGED,
      request: {
        requestedStage: RECOVERY_STAGE.MATCH_IDENTIFIED,
        changesHandover: false,
        confirmsHandover: false,
        setsRating: false,
      },
    });
    assert.deepEqual(decision, {
      allowed: true,
      stage: RECOVERY_STAGE.MATCH_IDENTIFIED,
      staffOverride: true,
    });
  });

  test("rejected matches and closed cases refuse participant updates", () => {
    assertDenied(plan({ matchStatus: REJECTED }), "conflict", /rejected/);
    assertDenied(plan({ currentStage: RECOVERY_STAGE.CASE_CLOSED }), "conflict", /closed/);
  });

  test("a handover cannot be arranged before ownership is verified", () => {
    assertDenied(
      plan({
        matchStatus: VERIFYING,
        currentStage: RECOVERY_STAGE.VERIFICATION_PENDING,
        request: { changesHandover: true, confirmsHandover: false, setsRating: false },
      }),
      "conflict",
      /Ownership must be verified/
    );
  });

  test("handover details are locked once the item is returned", () => {
    assertDenied(
      plan({
        currentStage: RECOVERY_STAGE.ITEM_RETURNED,
        request: { changesHandover: true, confirmsHandover: false, setsRating: false },
      }),
      "conflict",
      /locked/
    );
  });

  test("rating requires both confirmations", () => {
    assertDenied(
      plan({
        request: { changesHandover: false, confirmsHandover: false, setsRating: true },
        next: { ownerConfirmed: true, finderConfirmed: false, handoverScheduled: true },
      }),
      "conflict",
      /both parties/
    );
  });

  test("participants cannot move the stage backwards", () => {
    assertDenied(
      plan({
        currentStage: RECOVERY_STAGE.HANDOVER_ARRANGED,
        request: {
          requestedStage: RECOVERY_STAGE.OWNERSHIP_VERIFIED,
          changesHandover: false,
          confirmsHandover: false,
          setsRating: false,
        },
      }),
      "conflict",
      /forward/
    );
  });

  test("participants cannot skip ahead of what the facts justify", () => {
    assertDenied(
      plan({
        request: {
          requestedStage: RECOVERY_STAGE.ITEM_RETURNED,
          changesHandover: false,
          confirmsHandover: false,
          setsRating: false,
        },
        next: { ownerConfirmed: true, finderConfirmed: false, handoverScheduled: true },
      }),
      "conflict",
      /Both the owner and the finder/
    );
  });

  test("the finder cannot close the case on the owner's behalf", () => {
    assertDenied(
      plan({
        actor: FINDER,
        currentStage: RECOVERY_STAGE.ITEM_RETURNED,
        request: {
          requestedStage: RECOVERY_STAGE.CASE_CLOSED,
          changesHandover: false,
          confirmsHandover: false,
          setsRating: false,
        },
        next: { ownerConfirmed: true, finderConfirmed: true, handoverScheduled: true },
      }),
      "conflict"
    );
  });
});
