import { ROLES, type Role } from "@/lib/constants";
import { badRequest, conflict, forbidden, notFound } from "@/lib/errors";

/**
 * Pure authorization rules for the staff console. They take plain data (no
 * Prisma, no request) so the rules can be unit tested in isolation.
 */

/** The parts of the signed-in staff user that scoping decisions need. */
export interface ScopedActor {
  id: string;
  institutionId: string | null;
}

/**
 * Staff tied to an institution only see and act on that institution's data.
 * Returns the institution id to filter on, or null for campus-wide accounts.
 */
export function scopeInstitutionId(actor: ScopedActor): string | null {
  return actor.institutionId ?? null;
}

/**
 * Throws 404 when an entity belongs to another institution than the actor's.
 * A 404 (rather than 403) avoids confirming that the id exists elsewhere.
 */
export function assertInInstitution(
  actor: ScopedActor,
  entityInstitutionIds: ReadonlyArray<string | null | undefined>,
  message = "Resource not found."
): void {
  const scope = scopeInstitutionId(actor);
  if (!scope) return;
  if (!entityInstitutionIds.some((id) => id === scope)) {
    throw notFound(message);
  }
}

/** Requested role/suspension change (undefined = unchanged). */
export interface UserUpdatePatch {
  role?: Role;
  isSuspended?: boolean;
}

/** Current state of the account being changed. */
export interface UserUpdateTarget {
  id: string;
  role: string;
  isSuspended: boolean;
}

/** True when the patch would take an active administrator out of service. */
export function removesActiveAdmin(target: UserUpdateTarget, patch: UserUpdatePatch): boolean {
  const isActiveAdmin = target.role === ROLES.ADMIN && !target.isSuspended;
  if (!isActiveAdmin) return false;
  const demoted = patch.role !== undefined && patch.role !== ROLES.ADMIN;
  const suspended = patch.isSuspended === true;
  return demoted || suspended;
}

/**
 * Guards role/suspension changes:
 * - the patch must change something;
 * - administrators cannot change their own role or suspension (prevents
 *   accidental self-lockout and self-escalation through a stale session);
 * - the last active administrator cannot be demoted or suspended.
 */
export function assertUserUpdateAllowed(params: {
  actorId: string;
  target: UserUpdateTarget;
  patch: UserUpdatePatch;
  activeAdminCount: number;
}): void {
  const { actorId, target, patch, activeAdminCount } = params;
  if (patch.role === undefined && patch.isSuspended === undefined) {
    throw badRequest("Provide a new role or suspension status.");
  }
  if (actorId === target.id) {
    throw forbidden("You cannot change your own role or suspension status.");
  }
  if (removesActiveAdmin(target, patch) && activeAdminCount <= 1) {
    throw conflict("At least one active administrator is required.");
  }
}
