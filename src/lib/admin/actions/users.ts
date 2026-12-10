import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { notFound } from "@/lib/errors";
import { assertInInstitution, assertUserUpdateAllowed } from "@/lib/admin/policy";
import type { ADMIN_ACTIONS } from "@/lib/admin/constants";
import type { AdminActionHandler } from "./types";

function describeChange(role: string | undefined, isSuspended: boolean | undefined): string {
  const parts: string[] = [];
  if (role !== undefined) parts.push(`role → ${role}`);
  if (isSuspended !== undefined) parts.push(isSuspended ? "suspended" : "reinstated");
  return parts.join(", ");
}

/**
 * Changes a user's role and/or suspension. ADMIN-only (enforced by the
 * route). The last-active-admin check and the write share one transaction so
 * two admins cannot demote each other at the same moment.
 */
export const updateUser: AdminActionHandler<typeof ADMIN_ACTIONS.UPDATE_USER> = async (
  input,
  actor
) => {
  const patch = { role: input.role, isSuspended: input.isSuspended };

  const target = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: input.userId },
      select: { id: true, name: true, role: true, isSuspended: true, institutionId: true },
    });
    if (!user) throw notFound("User not found.");
    assertInInstitution(actor, [user.institutionId], "User not found.");

    const activeAdminCount = await tx.user.count({
      where: { role: ROLES.ADMIN, isSuspended: false },
    });
    assertUserUpdateAllowed({ actorId: actor.id, target: user, patch, activeAdminCount });

    await tx.user.update({
      where: { id: user.id },
      data: {
        ...(patch.role !== undefined ? { role: patch.role } : {}),
        ...(patch.isSuspended !== undefined ? { isSuspended: patch.isSuspended } : {}),
      },
    });
    return user;
  });

  return {
    entityId: target.id,
    audit: {
      action: "USER_UPDATED",
      entityType: "User",
      summary: `Admin ${actor.name} updated ${target.name}: ${describeChange(patch.role, patch.isSuspended)}.`,
      metadata: {
        previous: { role: target.role, isSuspended: target.isSuspended },
        next: patch,
      },
    },
  };
};
