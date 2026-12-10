import { ROLES } from "@/lib/constants";

/**
 * Authorization policy helpers. Keeping role and ownership rules here gives
 * every route the same answer to "who may see or change this?".
 */
interface RoleHolder {
  id: string;
  role: string;
}

export function isAdmin(user: RoleHolder | null | undefined): boolean {
  return user?.role === ROLES.ADMIN;
}

/** Staff and administrators share campus-safety moderation powers. */
export function isStaff(user: RoleHolder | null | undefined): boolean {
  return user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;
}

interface MatchParties {
  lostReport: { userId: string };
  foundReport: { userId: string };
}

/** The owner (lost report) or the finder (found report) of a match. */
export function isMatchParticipant(user: RoleHolder, match: MatchParties): boolean {
  return user.id === match.lostReport.userId || user.id === match.foundReport.userId;
}

export function isMatchOwner(user: RoleHolder, match: MatchParties): boolean {
  return user.id === match.lostReport.userId;
}

export function isMatchFinder(user: RoleHolder, match: MatchParties): boolean {
  return user.id === match.foundReport.userId;
}

/** Participants and campus staff may view a match and its recovery case. */
export function canViewMatch(user: RoleHolder, match: MatchParties): boolean {
  return isStaff(user) || isMatchParticipant(user, match);
}
