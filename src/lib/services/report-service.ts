import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { badRequest } from "@/lib/errors";
import { generateReportCode } from "@/lib/utils";
import {
  AGENT_NAMES,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  MODERATION_STATUS,
  REPORT_STATUS,
  TOP_MATCHES_AFTER_SUBMIT,
  type ReportKind,
} from "@/lib/constants";
import type { FoundReportInput, LostReportInput } from "@/lib/validation";
import {
  buildVisualSignatureVector,
  runImageIntelligenceAgent,
  runIntakeAgent,
} from "@/lib/agents/intelligence";
import type { IntakeAnalysisResult } from "@/lib/agents/types";
import { recordAgentLog, runMatchingPipelineForReport } from "@/lib/agents/workflow";

/**
 * Report submission service shared by `POST /api/reports/lost` and
 * `POST /api/reports/found`: validates the campus location, runs the Intake
 * and Image agents, persists the report, triggers the Matching Agent and
 * returns the top matches for the confirmation screen.
 */

type UploadedImageInput = LostReportInput["images"][number];

/** The signed-in user submitting a report. */
export interface ReportAuthor {
  id: string;
}

/** Item fields the Image Intelligence Agent uses as context. */
interface ItemContext {
  title: string;
  category: string;
  color?: string;
  brand?: string;
}

/** Nested `ItemImage` create input, valid for both lost and found reports. */
export interface ImageCreateInput {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  aiCategory: string;
  aiColor: string;
  aiBrand: string;
  aiTags: string;
  aiSummary: string;
  visualVector: string;
}

/** Nested `ItemAttribute` create input, valid for both lost and found reports. */
export interface AttributeCreateInput {
  key: string;
  value: string;
  isPrivate: boolean;
  sourceAgent: string;
}

interface ReportLocation {
  id: string;
  name: string;
  zone: string;
  institutionId: string;
}

const createdReportSelect = {
  id: true,
  reportCode: true,
  title: true,
  aiSummary: true,
} as const;

type CreatedReport = Prisma.LostReportGetPayload<{ select: typeof createdReportSelect }>;

/** Marker telling staff a found report holds sealed ownership-verification details. */
const PRIVATE_VERIFICATION_MARKER: AttributeCreateInput = {
  key: "private_verification_stored",
  value: "Encrypted/Private verification reference recorded",
  isPrivate: true,
  sourceAgent: AGENT_NAMES.VERIFICATION,
};

const counterpartCardSelect = {
  id: true,
  reportCode: true,
  title: true,
  category: true,
  publicAreaLabel: true,
  images: { take: 1, select: { url: true } },
} as const;

const lostTopMatchInclude = {
  foundReport: { select: { ...counterpartCardSelect, dateFound: true } },
} as const satisfies Prisma.PotentialMatchInclude;

const foundTopMatchInclude = {
  lostReport: { select: { ...counterpartCardSelect, dateLost: true } },
} as const satisfies Prisma.PotentialMatchInclude;

export type LostTopMatch = Prisma.PotentialMatchGetPayload<{ include: typeof lostTopMatchInclude }>;
export type FoundTopMatch = Prisma.PotentialMatchGetPayload<{
  include: typeof foundTopMatchInclude;
}>;

export interface SubmittedReport<TMatch> {
  report: CreatedReport & { intake: IntakeAnalysisResult };
  matches: TMatch[];
}

function emptyToNull(value: string | undefined): string | null {
  return value ? value : null;
}

/** Privacy-safe area label shown publicly instead of the exact spot. */
function buildPublicAreaLabel(location: Pick<ReportLocation, "name" | "zone">): string {
  return `${location.name} (${location.zone})`;
}

async function requireActiveLocation(campusLocationId: string): Promise<ReportLocation> {
  const location = await prisma.campusLocation.findFirst({
    where: { id: campusLocationId, isActive: true },
    select: { id: true, name: true, zone: true, institutionId: true },
  });
  if (!location) throw badRequest("Selected campus location does not exist.");
  return location;
}

/**
 * Runs the Image Intelligence Agent over each uploaded photo. Analysis already
 * produced at upload time wins; the agent fills any gaps and computes the
 * visual signature used by the Matching Agent.
 */
export function buildImageCreateInputs(
  images: UploadedImageInput[],
  item: ItemContext
): ImageCreateInput[] {
  return images.map((img) => {
    const analysis = runImageIntelligenceAgent({
      fileName: img.fileName,
      title: item.title,
      category: item.category,
      color: item.color,
      brand: item.brand,
    });
    const tags = img.aiTags || analysis.aiTags;
    return {
      url: img.url,
      fileName: img.fileName,
      mimeType: img.mimeType,
      sizeBytes: img.sizeBytes,
      aiCategory: img.aiCategory || analysis.aiCategory,
      aiColor: img.aiColor || analysis.aiColor,
      aiBrand: img.aiBrand || analysis.aiBrand,
      aiTags: JSON.stringify(tags),
      aiSummary: img.aiSummary || analysis.aiSummary,
      visualVector: JSON.stringify(
        buildVisualSignatureVector({
          category: item.category,
          color: item.color,
          brand: item.brand,
          tags,
          title: item.title,
        })
      ),
    };
  });
}

/**
 * Converts Intake Agent attributes into nested create inputs. With
 * `forcePublic`, every extracted attribute is stored as public (found reports
 * keep their secrets in `privateVerification` instead).
 */
export function buildAttributeCreateInputs(
  attributes: IntakeAnalysisResult["extractedAttributes"],
  options: { forcePublic?: boolean } = {}
): AttributeCreateInput[] {
  return attributes.map((attribute) => ({
    key: attribute.key,
    value: attribute.value,
    isPrivate: options.forcePublic ? false : Boolean(attribute.isPrivate),
    sourceAgent: AGENT_NAMES.INTAKE,
  }));
}

/** Records the Intake Agent entry and, when photos were attached, the Image Agent entry. */
export async function logIntakeAndImages(params: {
  kind: ReportKind;
  actorId: string;
  report: Pick<CreatedReport, "id" | "reportCode">;
  intakeSummary: string;
  imageCount: number;
}): Promise<void> {
  const entityType =
    params.kind === "LOST" ? AUDIT_ENTITY_TYPES.LOST_REPORT : AUDIT_ENTITY_TYPES.FOUND_REPORT;

  await recordAgentLog({
    actorId: params.actorId,
    agentName: AGENT_NAMES.INTAKE,
    action:
      params.kind === "LOST"
        ? AUDIT_ACTIONS.LOST_REPORT_CREATED
        : AUDIT_ACTIONS.FOUND_REPORT_CREATED,
    entityType,
    entityId: params.report.id,
    summary: params.intakeSummary,
  });

  if (params.imageCount === 0) return;
  await recordAgentLog({
    actorId: params.actorId,
    agentName: AGENT_NAMES.IMAGE,
    action: AUDIT_ACTIONS.IMAGES_ANALYZED,
    entityType,
    entityId: params.report.id,
    summary: `Image Intelligence Agent scanned ${params.imageCount} uploaded photo(s) for ${params.report.reportCode}.`,
  });
}

/** Runs the Matching Agent and flags the report MATCHED when it found candidates. */
async function runMatchingAndMarkMatched(kind: ReportKind, reportId: string): Promise<void> {
  const matches = await runMatchingPipelineForReport(kind, reportId);
  if (matches.length === 0) return;

  const update = { where: { id: reportId }, data: { status: REPORT_STATUS.MATCHED } };
  if (kind === "LOST") {
    await prisma.lostReport.update(update);
  } else {
    await prisma.foundReport.update(update);
  }
}

/** Best-scoring matches for a freshly submitted report, with a compact counterpart card. */
export function hydrateTopMatches(kind: "LOST", reportId: string): Promise<LostTopMatch[]>;
export function hydrateTopMatches(kind: "FOUND", reportId: string): Promise<FoundTopMatch[]>;
export function hydrateTopMatches(
  kind: ReportKind,
  reportId: string
): Promise<LostTopMatch[] | FoundTopMatch[]> {
  const ranking = { orderBy: { overallScore: "desc" }, take: TOP_MATCHES_AFTER_SUBMIT } as const;
  return kind === "LOST"
    ? prisma.potentialMatch.findMany({
        where: { lostReportId: reportId },
        include: lostTopMatchInclude,
        ...ranking,
      })
    : prisma.potentialMatch.findMany({
        where: { foundReportId: reportId },
        include: foundTopMatchInclude,
        ...ranking,
      });
}

/** Fields both report kinds derive from the author, location, input and intake analysis. */
function buildSharedReportData(
  author: ReportAuthor,
  location: ReportLocation,
  input: LostReportInput | FoundReportInput,
  intake: IntakeAnalysisResult
): {
  userId: string;
  institutionId: string;
  campusLocationId: string;
  title: string;
  category: string;
  description: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  locationDetails: string | null;
  publicAreaLabel: string;
  status: string;
  moderationStatus: string;
  aiSummary: string;
  aiKeywords: string;
  images: { create: ImageCreateInput[] };
} {
  return {
    userId: author.id,
    // The report belongs to the campus where the item was lost or found.
    institutionId: location.institutionId,
    campusLocationId: location.id,
    title: input.title,
    category: input.category,
    description: input.description,
    brand: emptyToNull(input.brand),
    model: emptyToNull(input.model),
    color: emptyToNull(input.color),
    locationDetails: emptyToNull(input.locationDetails),
    publicAreaLabel: buildPublicAreaLabel(location),
    status: REPORT_STATUS.OPEN,
    moderationStatus: MODERATION_STATUS.APPROVED,
    aiSummary: intake.summary,
    aiKeywords: JSON.stringify(intake.extractedKeywords),
    images: { create: buildImageCreateInputs(input.images, input) },
  };
}

/** Post-create steps shared by both kinds: agent audit trail, then the Matching Agent. */
async function finalizeSubmission(
  kind: ReportKind,
  author: ReportAuthor,
  report: CreatedReport,
  intake: IntakeAnalysisResult,
  imageCount: number
): Promise<void> {
  await logIntakeAndImages({
    kind,
    actorId: author.id,
    report,
    intakeSummary: intake.summary,
    imageCount,
  });
  await runMatchingAndMarkMatched(kind, report.id);
}

/** Creates a lost-item report, runs the agent pipeline and returns the top matches. */
export async function createLostReport(
  author: ReportAuthor,
  input: LostReportInput
): Promise<SubmittedReport<LostTopMatch>> {
  const location = await requireActiveLocation(input.campusLocationId);
  const intake = runIntakeAgent({
    title: input.title,
    category: input.category,
    description: input.description,
    brand: input.brand,
    model: input.model,
    color: input.color,
    distinctiveMarks: input.distinctiveMarks,
  });

  const report = await prisma.lostReport.create({
    data: {
      ...buildSharedReportData(author, location, input, intake),
      reportCode: generateReportCode("LST"),
      distinctiveMarks: emptyToNull(input.distinctiveMarks),
      approxValue: emptyToNull(input.approxValue),
      privateNotes: emptyToNull(input.privateNotes),
      dateLost: new Date(input.dateLost),
      timeLost: emptyToNull(input.timeLost),
      preferredContact: input.preferredContact,
      shareContactConsent: input.shareContactConsent,
      rewardInfo: emptyToNull(input.rewardInfo),
      attributes: { create: buildAttributeCreateInputs(intake.extractedAttributes) },
    },
    select: createdReportSelect,
  });

  await finalizeSubmission("LOST", author, report, intake, input.images.length);
  const matches = await hydrateTopMatches("LOST", report.id);
  return { report: { ...report, intake }, matches };
}

/** Creates a found-item report, runs the agent pipeline and returns the top matches. */
export async function createFoundReport(
  author: ReportAuthor,
  input: FoundReportInput
): Promise<SubmittedReport<FoundTopMatch>> {
  const location = await requireActiveLocation(input.campusLocationId);
  const intake = runIntakeAgent({
    title: input.title,
    category: input.category,
    description: input.description,
    brand: input.brand,
    model: input.model,
    color: input.color,
    distinctiveMarks: input.visibleDetails,
  });

  const report = await prisma.foundReport.create({
    data: {
      ...buildSharedReportData(author, location, input, intake),
      reportCode: generateReportCode("FND"),
      visibleDetails: emptyToNull(input.visibleDetails),
      privateVerification: input.privateVerification,
      dateFound: new Date(input.dateFound),
      timeFound: emptyToNull(input.timeFound),
      custodyLocation: input.custodyLocation,
      handoverPreference: input.handoverPreference,
      canDeliverToSecurity: input.canDeliverToSecurity,
      attributes: {
        create: [
          ...buildAttributeCreateInputs(intake.extractedAttributes, { forcePublic: true }),
          PRIVATE_VERIFICATION_MARKER,
        ],
      },
    },
    select: createdReportSelect,
  });

  await finalizeSubmission("FOUND", author, report, intake, input.images.length);
  const matches = await hydrateTopMatches("FOUND", report.id);
  return { report: { ...report, intake }, matches };
}
