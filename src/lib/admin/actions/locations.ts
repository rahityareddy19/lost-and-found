import { prisma } from "@/lib/prisma";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { assertInInstitution, scopeInstitutionId } from "@/lib/admin/policy";
import { placeNewLocation } from "@/lib/admin/geo";
import type { ADMIN_ACTIONS } from "@/lib/admin/constants";
import type { CurrentUser } from "@/lib/auth";
import type { AdminActionHandler } from "./types";

/**
 * New locations belong to the admin's own institution. Campus-wide accounts
 * (no institution) fall back to the oldest institution, which is the primary
 * campus in single-tenant deployments.
 */
async function resolveInstitutionId(actor: CurrentUser): Promise<string> {
  const scoped = scopeInstitutionId(actor);
  if (scoped) return scoped;
  const first = await prisma.institution.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!first) throw badRequest("No institution is configured yet.");
  return first.id;
}

/** Adds a campus location (optionally a safe handover hub) near the existing ones. */
export const createLocation: AdminActionHandler<typeof ADMIN_ACTIONS.CREATE_LOCATION> = async (
  input,
  actor
) => {
  const institutionId = await resolveInstitutionId(actor);
  const [existing, duplicate] = await Promise.all([
    prisma.campusLocation.findMany({
      where: { institutionId },
      select: { latitude: true, longitude: true, mapX: true, mapY: true },
    }),
    prisma.campusLocation.findFirst({
      where: { institutionId, name: input.name },
      select: { id: true },
    }),
  ]);
  if (duplicate) throw conflict(`A location named "${input.name}" already exists.`);

  const location = await prisma.campusLocation.create({
    data: {
      institutionId,
      name: input.name,
      zone: input.zone,
      buildingCode: input.buildingCode ? input.buildingCode.toUpperCase() : null,
      isSafeHub: input.isSafeHub,
      ...placeNewLocation(existing),
    },
    select: { id: true },
  });

  return {
    entityId: location.id,
    audit: {
      action: "LOCATION_CREATED",
      entityType: "CampusLocation",
      summary: `Staff ${actor.name} added ${input.isSafeHub ? "safe hub" : "location"} "${input.name}" (${input.zone}).`,
    },
  };
};

/** Toggles safe-hub status (default) and/or active status of a location. */
export const toggleLocation: AdminActionHandler<typeof ADMIN_ACTIONS.TOGGLE_LOCATION> = async (
  input,
  actor
) => {
  const location = await prisma.campusLocation.findUnique({
    where: { id: input.locationId },
    select: { id: true, name: true, institutionId: true, isSafeHub: true, isActive: true },
  });
  if (!location) throw notFound("Location not found.");
  assertInInstitution(actor, [location.institutionId], "Location not found.");

  const next = {
    isSafeHub:
      input.isSafeHub ?? (input.isActive === undefined ? !location.isSafeHub : location.isSafeHub),
    isActive: input.isActive ?? location.isActive,
  };
  await prisma.campusLocation.update({ where: { id: location.id }, data: next });

  return {
    entityId: location.id,
    audit: {
      action: "LOCATION_UPDATED",
      entityType: "CampusLocation",
      summary: `Staff ${actor.name} set "${location.name}" to ${next.isSafeHub ? "safe hub" : "standard"}${next.isActive ? "" : " (inactive)"}.`,
      metadata: next,
    },
  };
};
