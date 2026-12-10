import {
  MATCH_ACTION,
  MATCH_STATUS,
  RECOVERY_STAGE,
  RECOVERY_STAGES,
  VERIFICATION_OUTCOME,
  type MatchAction,
  type MatchStatus,
  type RecoveryStage,
  type VerificationOutcome,
} from "@/lib/constants";
import { isMatchFinder, isMatchOwner, isStaff } from "@/lib/policy";

/**
 * Pure state machines for the match -> verification -> recovery lifecycle.
 *
 * Routes load data, ask these functions whether a change is allowed, then
 * persist the answer. Keeping the rules free of I/O makes them easy to unit
 * test and keeps every route on the same definition of a legal transition.
 */

// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

/** How the caller relates to a match or its recovery case. */
export interface LifecycleActor {
  isOwner: boolean;
  isFinder: boolean;
  isStaff: boolean;
}

/** Derives the caller's relationship to a match from its two reports. */
export function getLifecycleActor(
  user: { id: string; role: string },
  match: { lostReport: { userId: string }; foundReport: { userId: string } }
): LifecycleActor {
  return {
    isOwner: isMatchOwner(user, match),
    isFinder: isMatchFinder(user, match),
    isStaff: isStaff(user),
  };
}

function isParticipantActor(actor: LifecycleActor): boolean {
  return actor.isOwner || actor.isFinder;
}

// ---------------------------------------------------------------------------
// Match status machine
// ---------------------------------------------------------------------------

/** Statuses after which no participant action or verification is accepted. */
export const TERMINAL_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.REJECTED,
  MATCH_STATUS.RECOVERED,
];

interface MatchTransition {
  from: readonly MatchStatus[];
  to: MatchStatus;
}

/** Allowed source statuses and resulting status for every match action. */
const MATCH_TRANSITIONS: Record<MatchAction, MatchTransition> = {
  [MATCH_ACTION.CONFIRM]: {
    from: [MATCH_STATUS.PENDING],
    to: MATCH_STATUS.CONFIRMED,
  },
  [MATCH_ACTION.REJECT]: {
    from: [
      MATCH_STATUS.PENDING,
      MATCH_STATUS.CONFIRMED,
      MATCH_STATUS.VERIFYING,
      MATCH_STATUS.MANUAL_REVIEW,
      MATCH_STATUS.VERIFIED,
    ],
    to: MATCH_STATUS.REJECTED,
  },
  [MATCH_ACTION.START_VERIFICATION]: {
    from: [MATCH_STATUS.PENDING, MATCH_STATUS.CONFIRMED, MATCH_STATUS.VERIFYING],
    to: MATCH_STATUS.VERIFYING,
  },
  // Opening recovery does not change the match status; it stays VERIFIED
  // until both parties confirm the handover.
  [MATCH_ACTION.START_RECOVERY]: {
    from: [MATCH_STATUS.VERIFIED],
    to: MATCH_STATUS.VERIFIED,
  },
};

/** Actions only the owner (lost-report author) or campus staff may take. */
const OWNER_ONLY_MATCH_ACTIONS: ReadonlySet<MatchAction> = new Set([
  MATCH_ACTION.CONFIRM,
  MATCH_ACTION.START_VERIFICATION,
]);

function isMatchStatus(status: string): status is MatchStatus {
  return Object.values<string>(MATCH_STATUS).includes(status);
}

/** True when the match is closed (rejected or recovered). */
export function isTerminalMatchStatus(status: string): boolean {
  return TERMINAL_MATCH_STATUSES.some((terminal) => terminal === status);
}

/**
 * Returns the status a match moves to when `action` is applied, or `null`
 * when the action is not allowed from `status`.
 */
export function getNextMatchStatus(status: string, action: MatchAction): MatchStatus | null {
  if (!isMatchStatus(status)) return null;
  const transition = MATCH_TRANSITIONS[action];
  return transition.from.includes(status) ? transition.to : null;
}

/**
 * Role rules for match actions: the owner confirms and starts verification,
 * either participant may reject or open recovery, staff may do anything.
 */
export function canActorPerformMatchAction(actor: LifecycleActor, action: MatchAction): boolean {
  if (actor.isStaff) return true;
  if (OWNER_ONLY_MATCH_ACTIONS.has(action)) return actor.isOwner;
  return isParticipantActor(actor);
}

// ---------------------------------------------------------------------------
// Ownership verification
// ---------------------------------------------------------------------------

/** Statuses from which the owner may submit verification answers. */
export const VERIFIABLE_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.PENDING,
  MATCH_STATUS.CONFIRMED,
  MATCH_STATUS.VERIFYING,
  MATCH_STATUS.MANUAL_REVIEW,
];

/** True when a verification attempt may be recorded for a match in `status`. */
export function canAttemptVerification(status: string): boolean {
  return VERIFIABLE_MATCH_STATUSES.some((allowed) => allowed === status);
}

/**
 * Match status after a verification attempt. A failed attempt never
 * downgrades a decided match, and does not pull a match out of the staff
 * manual-review queue.
 */
export function getMatchStatusAfterVerification(
  current: string,
  outcome: VerificationOutcome
): MatchStatus {
  if (!isMatchStatus(current)) return MATCH_STATUS.VERIFYING;
  if (!canAttemptVerification(current)) return current;
  if (outcome === VERIFICATION_OUTCOME.VERIFIED) return MATCH_STATUS.VERIFIED;
  if (outcome === VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW) return MATCH_STATUS.MANUAL_REVIEW;
  return current === MATCH_STATUS.MANUAL_REVIEW
    ? MATCH_STATUS.MANUAL_REVIEW
    : MATCH_STATUS.VERIFYING;
}

// ---------------------------------------------------------------------------
// Messaging
// ---------------------------------------------------------------------------

/**
 * A new conversation may be opened once someone has acted on the match
 * (confirmed or started verification) and it has not been rejected.
 * Unreviewed (PENDING) suggestions stay chat-free to limit scam outreach.
 */
export const CONVERSATION_OPEN_MATCH_STATUSES: readonly MatchStatus[] = [
  MATCH_STATUS.CONFIRMED,
  MATCH_STATUS.VERIFYING,
  MATCH_STATUS.MANUAL_REVIEW,
  MATCH_STATUS.VERIFIED,
  MATCH_STATUS.RECOVERED,
];

/** True when a participant may open a new chat for a match in `status`. */
export function canOpenConversationForMatch(status: string): boolean {
  return CONVERSATION_OPEN_MATCH_STATUSES.some((allowed) => allowed === status);
}

// ---------------------------------------------------------------------------
// Recovery stage machine
// ---------------------------------------------------------------------------

/** Position of a stage in the forward recovery order. */
export function recoveryStageIndex(stage: RecoveryStage): number {
  return RECOVERY_STAGES.indexOf(stage);
}

/** Narrows a stored string to a known recovery stage. */
export function isRecoveryStage(value: string): value is RecoveryStage {
  return RECOVERY_STAGES.some((stage) => stage === value);
}

function laterStage(a: RecoveryStage, b: RecoveryStage): RecoveryStage {
  return recoveryStageIndex(a) >= recoveryStageIndex(b) ? a : b;
}

/** Ownership counts as verified once the match is verified or a stage past it was reached. */
export function isOwnershipVerified(matchStatus: string, stage: RecoveryStage): boolean {
  return (
    matchStatus === MATCH_STATUS.VERIFIED ||
    matchStatus === MATCH_STATUS.RECOVERED ||
    recoveryStageIndex(stage) >= recoveryStageIndex(RECOVERY_STAGE.OWNERSHIP_VERIFIED)
  );
}

/** Facts about a recovery case after the requested changes are applied. */
export interface RecoveryFacts {
  ownershipVerified: boolean;
  /** Both a handover location and a handover time are set. */
  handoverScheduled: boolean;
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  /** The owner asked to close the case (by rating it or requesting CASE_CLOSED). */
  closeRequested: boolean;
}

function stageJustifiedByFacts(facts: RecoveryFacts): RecoveryStage {
  if (!facts.ownershipVerified) return RECOVERY_STAGE.MATCH_IDENTIFIED;
  if (facts.ownerConfirmed && facts.finderConfirmed) {
    return facts.closeRequested ? RECOVERY_STAGE.CASE_CLOSED : RECOVERY_STAGE.ITEM_RETURNED;
  }
  return facts.handoverScheduled
    ? RECOVERY_STAGE.HANDOVER_ARRANGED
    : RECOVERY_STAGE.OWNERSHIP_VERIFIED;
}

/**
 * The furthest stage the facts justify, never earlier than `current`.
 * ITEM_RETURNED and CASE_CLOSED are reachable only after both parties confirm.
 */
export function deriveRecoveryStage(current: RecoveryStage, facts: RecoveryFacts): RecoveryStage {
  return laterStage(current, stageJustifiedByFacts(facts));
}

/** What a recovery PATCH asks to change. */
export interface RecoveryUpdateRequest {
  requestedStage?: RecoveryStage;
  changesHandover: boolean;
  confirmsHandover: boolean;
  setsRating: boolean;
}

/** Recovery case state after the request's confirmations and schedule are applied. */
export interface RecoveryNextState {
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  handoverScheduled: boolean;
}

/** Input to {@link planRecoveryUpdate}. */
export interface RecoveryUpdateInput {
  currentStage: RecoveryStage;
  matchStatus: string;
  actor: LifecycleActor;
  request: RecoveryUpdateRequest;
  next: RecoveryNextState;
}

/** Outcome of {@link planRecoveryUpdate}: the stage to persist, or why the update is refused. */
export type RecoveryDecision =
  | { allowed: true; stage: RecoveryStage; staffOverride: boolean }
  | { allowed: false; kind: "forbidden" | "conflict"; reason: string };

const STAGE_REQUIREMENTS: Record<RecoveryStage, string> = {
  MATCH_IDENTIFIED: "This recovery stage is not available.",
  VERIFICATION_PENDING: "Start ownership verification from the match first.",
  OWNERSHIP_VERIFIED: "Ownership must be verified before recovery can continue.",
  HANDOVER_ARRANGED: "Set a handover location and time after ownership is verified.",
  ITEM_RETURNED: "Both the owner and the finder must confirm the handover first.",
  CASE_CLOSED: "The owner closes the case after both parties confirm the handover.",
};

function deny(kind: "forbidden" | "conflict", reason: string): RecoveryDecision {
  return { allowed: false, kind, reason };
}

/** Role checks that apply to every caller, staff included. */
function checkRecoveryRoles(
  actor: LifecycleActor,
  request: RecoveryUpdateRequest
): RecoveryDecision | null {
  if (request.setsRating && !actor.isOwner) {
    return deny("forbidden", "Only the item owner can rate the recovery or leave feedback.");
  }
  if (request.confirmsHandover && !isParticipantActor(actor)) {
    return deny("forbidden", "Only the owner or the finder can confirm the handover.");
  }
  return null;
}

/** Preconditions for a participant update, based on the current case and match. */
function checkParticipantPreconditions(
  input: RecoveryUpdateInput,
  ownershipVerified: boolean
): RecoveryDecision | null {
  const { currentStage, matchStatus, request, next } = input;
  if (matchStatus === MATCH_STATUS.REJECTED) {
    return deny("conflict", "This match was rejected, so its recovery case is closed to updates.");
  }
  if (currentStage === RECOVERY_STAGE.CASE_CLOSED) {
    return deny("conflict", "This recovery case is already closed.");
  }
  if ((request.changesHandover || request.confirmsHandover) && !ownershipVerified) {
    return deny(
      "conflict",
      "Ownership must be verified before a handover can be arranged or confirmed."
    );
  }
  const returned =
    recoveryStageIndex(currentStage) >= recoveryStageIndex(RECOVERY_STAGE.ITEM_RETURNED);
  if (request.changesHandover && returned) {
    return deny("conflict", "Handover details are locked once the item is returned.");
  }
  if (request.setsRating && !(next.ownerConfirmed && next.finderConfirmed)) {
    return deny("conflict", "You can rate the recovery once both parties confirm the handover.");
  }
  return null;
}

/**
 * Decides the next recovery stage for a PATCH.
 *
 * - Participants (owner/finder) move forward only, and only as far as the
 *   facts allow: ITEM_RETURNED / CASE_CLOSED require both confirmations,
 *   which are derived server-side rather than trusted from the client.
 * - Only the owner may rate; only participants may confirm the handover.
 * - Staff who are not participants may set any stage (manual case management).
 */
export function planRecoveryUpdate(input: RecoveryUpdateInput): RecoveryDecision {
  const { actor, request, next, currentStage, matchStatus } = input;
  const roleError = checkRecoveryRoles(actor, request);
  if (roleError) return roleError;

  const ownershipVerified = isOwnershipVerified(matchStatus, currentStage);
  const derived = deriveRecoveryStage(currentStage, {
    ownershipVerified,
    handoverScheduled: next.handoverScheduled,
    ownerConfirmed: next.ownerConfirmed,
    finderConfirmed: next.finderConfirmed,
    closeRequested:
      actor.isOwner &&
      (request.setsRating || request.requestedStage === RECOVERY_STAGE.CASE_CLOSED),
  });

  if (actor.isStaff && !isParticipantActor(actor)) {
    return { allowed: true, stage: request.requestedStage ?? derived, staffOverride: true };
  }

  const preconditionError = checkParticipantPreconditions(input, ownershipVerified);
  if (preconditionError) return preconditionError;

  const requested = request.requestedStage;
  if (requested && recoveryStageIndex(requested) < recoveryStageIndex(currentStage)) {
    return deny("conflict", "Recovery stages can only move forward.");
  }
  if (requested && recoveryStageIndex(requested) > recoveryStageIndex(derived)) {
    return deny("conflict", STAGE_REQUIREMENTS[requested]);
  }
  return { allowed: true, stage: derived, staffOverride: false };
}

/** True when moving from `previous` to `next` completes the physical return. */
export function completesRecovery(previous: RecoveryStage, next: RecoveryStage): boolean {
  const returnedIndex = recoveryStageIndex(RECOVERY_STAGE.ITEM_RETURNED);
  return recoveryStageIndex(previous) < returnedIndex && recoveryStageIndex(next) >= returnedIndex;
}
