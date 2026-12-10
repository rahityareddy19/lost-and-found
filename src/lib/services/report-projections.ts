import type { Prisma } from "@prisma/client";
import {
  serializeReportPublic,
  type PublicReport,
  type ReportAccess,
  type SerializableReport,
} from "@/lib/agents/workflow";

/**
 * Prisma projections for public report views. Selecting columns explicitly
 * (instead of `include`) means private columns such as `privateVerification`,
 * `privateNotes` and exact `locationDetails` are never even loaded for
 * public responses.
 */

export const publicLocationSelect = {
  id: true,
  name: true,
  zone: true,
  mapX: true,
  mapY: true,
  latitude: true,
  longitude: true,
  isSafeHub: true,
} as const satisfies Prisma.CampusLocationSelect;

const publicImageSelect = {
  id: true,
  url: true,
  fileName: true,
  aiTags: true,
  aiColor: true,
  aiSummary: true,
} as const satisfies Prisma.ItemImageSelect;

/** Every image, oldest first (gallery on the detail page). */
export const allImages = {
  select: publicImageSelect,
  orderBy: { createdAt: "asc" },
} as const;

/** Only the cover image; keeps list payloads small (images may be inline data URLs). */
export const coverImage = { ...allImages, take: 1 } as const;

/** Columns shared by lost and found reports that public views need. */
const sharedReportColumns = {
  id: true,
  reportCode: true,
  title: true,
  category: true,
  description: true,
  brand: true,
  model: true,
  color: true,
  publicAreaLabel: true,
  status: true,
  moderationStatus: true,
  aiSummary: true,
  aiKeywords: true,
  createdAt: true,
  updatedAt: true,
  userId: true,
  campusLocationId: true,
  deletedAt: true,
  campusLocation: { select: publicLocationSelect },
} as const;

export const lostPublicColumns = {
  ...sharedReportColumns,
  distinctiveMarks: true,
  dateLost: true,
  timeLost: true,
  rewardInfo: true,
} as const satisfies Prisma.LostReportSelect;

export const foundPublicColumns = {
  ...sharedReportColumns,
  visibleDetails: true,
  dateFound: true,
  timeFound: true,
  custodyLocation: true,
  handoverPreference: true,
  canDeliverToSecurity: true,
} as const satisfies Prisma.FoundReportSelect;

/** Compact lost-report card (list views, counterparts, related items). */
export const lostCardSelect = {
  ...lostPublicColumns,
  images: coverImage,
} as const satisfies Prisma.LostReportSelect;

/** Compact found-report card (list views, counterparts, related items). */
export const foundCardSelect = {
  ...foundPublicColumns,
  images: coverImage,
} as const satisfies Prisma.FoundReportSelect;

/** Visibility-relevant state carried by every projected report. */
export interface ReportVisibilityState {
  userId: string;
  moderationStatus: string;
  deletedAt: Date | null;
}

export interface PublicLostRow extends SerializableReport, ReportVisibilityState {
  distinctiveMarks: string | null;
  dateLost: Date;
  timeLost: string | null;
  rewardInfo: string | null;
}

export interface PublicFoundRow extends SerializableReport, ReportVisibilityState {
  visibleDetails: string | null;
  dateFound: Date;
  timeFound: string | null;
  custodyLocation: string;
  handoverPreference: string;
  canDeliverToSecurity: boolean;
}

/** Serializes a projected lost report for the given viewer. */
export function toPublicLost(row: PublicLostRow, access: ReportAccess = {}): PublicReport {
  return serializeReportPublic(
    row,
    "LOST",
    {
      distinctiveMarks: row.distinctiveMarks,
      date: row.dateLost,
      time: row.timeLost,
      rewardInfo: row.rewardInfo,
    },
    access
  );
}

/** Serializes a projected found report; custody/handover are gated by `access`. */
export function toPublicFound(row: PublicFoundRow, access: ReportAccess = {}): PublicReport {
  return serializeReportPublic(
    row,
    "FOUND",
    {
      visibleDetails: row.visibleDetails,
      date: row.dateFound,
      time: row.timeFound,
      custodyLocation: row.custodyLocation,
      handoverPreference: row.handoverPreference,
      canDeliverToSecurity: row.canDeliverToSecurity,
    },
    access
  );
}
