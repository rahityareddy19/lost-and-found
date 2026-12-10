import { z } from "zod";
import {
  ITEM_CATEGORIES,
  MAX_IMAGES_PER_REPORT,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PREFERRED_CONTACT,
  RECOVERY_STAGES,
  REPORT_KINDS,
} from "@/lib/constants";

export { ITEM_CATEGORIES } from "@/lib/constants";

// ---------------------------------------------------------------------------
// Reusable field schemas
// ---------------------------------------------------------------------------

/** Database ids (cuid) and report codes are short URL-safe tokens. */
export const idSchema = z
  .string()
  .trim()
  .min(1, "Identifier is required")
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid identifier");

/** Strong-enough password: 8-72 chars (bcrypt truncates past 72 bytes) with a letter and a digit. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or less`)
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email("Please enter a valid email address");

/** Calendar date (YYYY-MM-DD or ISO) that parses and is not in the future. */
const pastDateSchema = (label: string) =>
  z
    .string()
    .min(1, `${label} is required`)
    .max(40)
    .refine((v) => !Number.isNaN(Date.parse(v)), `${label} must be a valid date`)
    .refine(
      (v) => Date.parse(v) <= Date.now() + 24 * 60 * 60 * 1000,
      `${label} cannot be in the future`
    );

/**
 * Image references accepted on reports. Only app-generated upload paths,
 * bundled demo illustrations, or inline base64 raster images are allowed,
 * which blocks `javascript:` URLs, SVG payloads and third-party trackers.
 */
export const SAFE_IMAGE_URL_PATTERN =
  /^(\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp|gif)|\/demo-items\/[a-z0-9-]+\.svg|data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+)$/;

export const safeImageUrlSchema = z
  .string()
  .max(7_000_000, "Image is too large")
  .regex(SAFE_IMAGE_URL_PATTERN, "Image URL must reference an uploaded image");

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: emailSchema,
  password: passwordSchema,
  institutionId: idSchema,
  phone: z
    .string()
    .trim()
    .max(25)
    .regex(/^[0-9+()\-.\s]*$/, "Phone number may only contain digits, spaces and + ( ) - .")
    .optional()
    .or(z.literal("")),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(PASSWORD_MAX_LENGTH),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1).max(128),
  newPassword: passwordSchema,
});

export const uploadedImageInputSchema = z.object({
  url: safeImageUrlSchema,
  fileName: z.string().trim().min(1).max(120),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"]),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
  aiTags: z.array(z.string().max(40)).max(20).optional(),
  aiColor: z.string().max(40).optional(),
  aiCategory: z.string().max(60).optional(),
  aiBrand: z.string().max(60).optional(),
  aiSummary: z.string().max(500).optional(),
});

export const lostReportSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  category: z.enum(ITEM_CATEGORIES, "Please choose a valid category"),
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing the item")
    .max(2000),
  brand: z.string().trim().max(60).optional().or(z.literal("")),
  model: z.string().trim().max(60).optional().or(z.literal("")),
  color: z.string().trim().max(40).optional().or(z.literal("")),
  distinctiveMarks: z.string().trim().max(500).optional().or(z.literal("")),
  approxValue: z.string().trim().max(40).optional().or(z.literal("")),
  privateNotes: z.string().trim().max(600).optional().or(z.literal("")),
  dateLost: pastDateSchema("Date lost"),
  timeLost: z.string().trim().max(40).optional().or(z.literal("")),
  campusLocationId: idSchema,
  locationDetails: z.string().trim().max(300).optional().or(z.literal("")),
  preferredContact: z.enum(PREFERRED_CONTACT).default("IN_APP"),
  shareContactConsent: z.boolean().default(false),
  rewardInfo: z.string().trim().max(160).optional().or(z.literal("")),
  images: z.array(uploadedImageInputSchema).max(MAX_IMAGES_PER_REPORT).default([]),
});

export const foundReportSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  category: z.enum(ITEM_CATEGORIES, "Please choose a valid category"),
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing the item")
    .max(2000),
  brand: z.string().trim().max(60).optional().or(z.literal("")),
  model: z.string().trim().max(60).optional().or(z.literal("")),
  color: z.string().trim().max(40).optional().or(z.literal("")),
  visibleDetails: z.string().trim().max(500).optional().or(z.literal("")),
  privateVerification: z
    .string()
    .trim()
    .min(6, "Please enter private ownership verification details (only used to verify real owners)")
    .max(800),
  dateFound: pastDateSchema("Date found"),
  timeFound: z.string().trim().max(40).optional().or(z.literal("")),
  campusLocationId: idSchema,
  locationDetails: z.string().trim().max(300).optional().or(z.literal("")),
  custodyLocation: z.string().trim().min(2, "Current custody location is required").max(200),
  handoverPreference: z.string().trim().min(2, "Safe handover preference is required").max(240),
  canDeliverToSecurity: z.boolean().default(true),
  images: z.array(uploadedImageInputSchema).max(MAX_IMAGES_PER_REPORT).default([]),
});

export const verificationSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: idSchema,
        answer: z.string().trim().min(1, "Please answer all verification questions").max(400),
      })
    )
    .min(1),
});

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(1200, "Message must be 1200 characters or less"),
});

export const recoveryUpdateSchema = z.object({
  stage: z.enum(RECOVERY_STAGES).optional(),
  handoverLocation: z.string().trim().max(200).optional(),
  handoverTime: z.string().trim().max(120).optional(),
  confirmHandover: z.boolean().optional(),
  proofImageUrl: safeImageUrlSchema.optional(),
  rating: z.number().int().min(1).max(5).optional(),
  feedback: z.string().trim().max(600).optional(),
  notes: z.string().trim().max(600).optional(),
});

export const flagReportSchema = z.object({
  reportType: z.enum(REPORT_KINDS),
  reportId: idSchema,
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(500).optional(),
});

export const matchWeightsSchema = z
  .object({
    image: z.number().min(0).max(100),
    category: z.number().min(0).max(100),
    colorBrand: z.number().min(0).max(100),
    description: z.number().min(0).max(100),
    time: z.number().min(0).max(100),
    location: z.number().min(0).max(100),
    distinctive: z.number().min(0).max(100),
  })
  .refine(
    (w) => Object.values(w).reduce((sum, v) => sum + v, 0) > 0,
    "At least one match weight must be greater than zero"
  );

// ---------------------------------------------------------------------------
// Auth & intake schemas (owned by auth/upload routes)
// ---------------------------------------------------------------------------
// Imports for this section live here so edits stay inside the section.
import { DEMO_PERSONAS } from "@/lib/constants";

/** Longest accepted one-time token (issued tokens are 64 hex characters). */
const ONE_TIME_TOKEN_MAX_LENGTH = 128;
const ITEM_TITLE_MAX_LENGTH = 120;
const ITEM_DESCRIPTION_MAX_LENGTH = 2000;
const ITEM_BRAND_MAX_LENGTH = 60;
const ITEM_MODEL_MAX_LENGTH = 60;
const ITEM_COLOR_MAX_LENGTH = 40;
const ITEM_CATEGORY_HINT_MAX_LENGTH = 60;
const DISTINCTIVE_MARKS_MAX_LENGTH = 500;

/** POST /api/auth/verify-email. A missing token is only honoured in demo mode. */
export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .max(ONE_TIME_TOKEN_MAX_LENGTH, "Verification token is invalid.")
    .optional(),
});

/** POST /api/auth/demo-login (demo mode only). */
export const demoLoginSchema = z.object({
  persona: z.enum(DEMO_PERSONAS, "Unknown demo persona").default("maya"),
});

/** POST /api/agents/intake: draft fields analysed by the live Intake Agent preview. */
export const intakePreviewSchema = z
  .object({
    title: z.string().trim().max(ITEM_TITLE_MAX_LENGTH).default(""),
    category: z.enum(ITEM_CATEGORIES, "Please choose a valid category").default("Other"),
    description: z.string().trim().max(ITEM_DESCRIPTION_MAX_LENGTH).default(""),
    brand: optionalText(ITEM_BRAND_MAX_LENGTH),
    model: optionalText(ITEM_MODEL_MAX_LENGTH),
    color: optionalText(ITEM_COLOR_MAX_LENGTH),
    distinctiveMarks: optionalText(DISTINCTIVE_MARKS_MAX_LENGTH),
  })
  .refine(
    (draft) => draft.title.length > 0 || draft.description.length > 0,
    "Add a title or description to analyse."
  );

/** Optional context hints sent as multipart fields with POST /api/uploads. */
export const uploadHintsSchema = z.object({
  title: optionalText(ITEM_TITLE_MAX_LENGTH),
  category: optionalText(ITEM_CATEGORY_HINT_MAX_LENGTH),
  color: optionalText(ITEM_COLOR_MAX_LENGTH),
  brand: optionalText(ITEM_BRAND_MAX_LENGTH),
});
export type UploadHints = z.infer<typeof uploadHintsSchema>;

// ---------------------------------------------------------------------------
// Report & claim schemas (owned by report routes)
// ---------------------------------------------------------------------------
// Imports for this section live here so edits stay inside the section.
import {
  BROWSE_DEFAULT_LIMIT,
  BROWSE_MAX_DISTANCE_METERS,
  BROWSE_MAX_LIMIT,
  BROWSE_SORTS,
  BROWSE_TABS,
  CLAIM_ACTIONS,
  CLAIM_NOTE_MAX_LENGTH,
  SEARCH_QUERY_MAX_LENGTH,
} from "@/lib/constants";

const MAX_CONFIDENCE_PERCENT = 100;
const BROWSE_COLOR_MAX_LENGTH = 40;
const BROWSE_BRAND_MAX_LENGTH = 60;

/** Query strings send `?key=` for cleared inputs; treat those as "not provided". */
const emptyAsUndefined = (value: unknown): unknown => (value === "" ? undefined : value);

const optionalQueryParam = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyAsUndefined, schema.optional());

const calendarDateSchema = (label: string) =>
  z.iso.date(`${label} must be a valid YYYY-MM-DD date`);

/** Query of `GET /api/reports` (public browse board). Numbers are coerced and bounded. */
export const reportBrowseQuerySchema = z
  .object({
    tab: z.enum(BROWSE_TABS, "Unknown browse tab").default("all"),
    q: z
      .string()
      .trim()
      .max(SEARCH_QUERY_MAX_LENGTH, `Search must be ${SEARCH_QUERY_MAX_LENGTH} characters or less`)
      .default(""),
    category: optionalQueryParam(z.enum(ITEM_CATEGORIES, "Unknown category")),
    locationId: optionalQueryParam(idSchema),
    color: optionalQueryParam(z.string().trim().max(BROWSE_COLOR_MAX_LENGTH)),
    brand: optionalQueryParam(z.string().trim().max(BROWSE_BRAND_MAX_LENGTH)),
    dateFrom: optionalQueryParam(calendarDateSchema("Start date")),
    dateTo: optionalQueryParam(calendarDateSchema("End date")),
    minConfidence: optionalQueryParam(z.coerce.number().min(0).max(MAX_CONFIDENCE_PERCENT)),
    maxDistance: optionalQueryParam(
      z.coerce.number().int().positive().max(BROWSE_MAX_DISTANCE_METERS)
    ),
    sort: z.enum(BROWSE_SORTS, "Unknown sort order").default("recent"),
    limit: z.preprocess(
      emptyAsUndefined,
      z.coerce.number().int().min(1).max(BROWSE_MAX_LIMIT).default(BROWSE_DEFAULT_LIMIT)
    ),
  })
  .refine((query) => !query.dateFrom || !query.dateTo || query.dateFrom <= query.dateTo, {
    message: "Start date must be on or before the end date",
    path: ["dateTo"],
  });
export type ReportBrowseQuery = z.infer<typeof reportBrowseQuerySchema>;

/** Body of `POST /api/reports/[id]/claim`. */
export const claimActionSchema = z.object({
  action: z.enum(CLAIM_ACTIONS, "Action must be CLAIM or CONTACT").default("CLAIM"),
  note: z
    .string()
    .trim()
    .max(CLAIM_NOTE_MAX_LENGTH, `Note must be ${CLAIM_NOTE_MAX_LENGTH} characters or less`)
    .optional(),
});
export type ClaimActionInput = z.infer<typeof claimActionSchema>;

export type LostReportInput = z.infer<typeof lostReportSchema>;
export type FoundReportInput = z.infer<typeof foundReportSchema>;
export type FlagReportInput = z.infer<typeof flagReportSchema>;

// ---------------------------------------------------------------------------
// Match, verification, recovery & messaging schemas
// ---------------------------------------------------------------------------
// Imports for this section live here so edits stay inside the section.
import {
  CONVERSATION_ACTION_VALUES,
  MATCH_ACTION_VALUES,
  MATCH_SCOPE,
  MATCH_SCOPE_VALUES,
  NOTIFICATION_FILTER_ALL,
  NOTIFICATION_TYPE_VALUES,
} from "@/lib/constants";

/** Query of `GET /api/matches`: `scope=all` is honoured for staff only. */
export const matchListQuerySchema = z.object({
  scope: z.enum(MATCH_SCOPE_VALUES, "Scope must be 'mine' or 'all'").default(MATCH_SCOPE.MINE),
});

/** Body of `POST /api/matches`: a what-if re-score with custom weights. */
export const matchTuningSchema = z.object({ weights: matchWeightsSchema });

/** Body of `PATCH /api/matches/[id]`. */
export const matchActionSchema = z.object({
  action: z.enum(MATCH_ACTION_VALUES, "Unknown match action"),
});

/** Body of `POST /api/messages`: post into a conversation, or open one for a match. */
export const sendMessageSchema = messageSchema
  .extend({
    conversationId: idSchema.optional(),
    matchId: idSchema.optional(),
  })
  .refine((v) => Boolean(v.conversationId ?? v.matchId), "Provide a conversationId or a matchId");

/** Query of `GET /api/messages`: optional active conversation id. */
export const conversationListQuerySchema = z.object({
  c: idSchema.optional(),
});

/** Body of `PATCH /api/messages/[conversationId]`: Trust & Safety actions. */
export const conversationActionSchema = z.object({
  action: z.enum(CONVERSATION_ACTION_VALUES, "Action must be BLOCK or REPORT"),
  reason: z.string().trim().max(300, "Reason must be 300 characters or less").optional(),
});

/** Query of `GET /api/notifications`. */
export const notificationListQuerySchema = z.object({
  type: z
    .enum([NOTIFICATION_FILTER_ALL, ...NOTIFICATION_TYPE_VALUES], "Unknown notification type")
    .default(NOTIFICATION_FILTER_ALL),
  unread: z
    .enum(["true", "false"], "unread must be true or false")
    .default("false")
    .transform((v) => v === "true"),
});

/** Body of `PATCH /api/notifications`: mark one notification, or all, as read. */
export const notificationUpdateSchema = z.union(
  [
    z.object({ markAll: z.literal(true) }),
    z.object({ id: idSchema, markAll: z.literal(false).optional() }),
  ],
  "Provide a notification id or markAll: true"
);

// ---------------------------------------------------------------------------
// Admin schemas
// ---------------------------------------------------------------------------
// Imports for this section live here so admin edits stay inside the section.
import { ROLE_VALUES } from "@/lib/constants";
import {
  ADMIN_ACTIONS,
  CLAIM_DECISIONS,
  FLAG_RESOLUTIONS,
  MODERATION_DECISIONS,
} from "@/lib/admin/constants";

/** True when every character is printable (no ASCII control chars) and not `<`/`>`. */
const isPlainLabel = (value: string): boolean =>
  Array.from(value).every((ch) => {
    const code = ch.charCodeAt(0);
    return code >= 0x20 && code !== 0x7f && ch !== "<" && ch !== ">";
  });

/** Plain single-line label (location names, zones): no markup or control characters. */
const adminLabelSchema = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(2, `${label} must be at least 2 characters`)
    .max(max, `${label} must be ${max} characters or less`)
    .refine(isPlainLabel, `${label} contains unsupported characters`);

const moderateReportActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.MODERATE_REPORT),
  reportType: z.enum(REPORT_KINDS),
  reportId: idSchema,
  moderationStatus: z.enum(MODERATION_DECISIONS),
});

const reviewClaimActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.REVIEW_CLAIM),
  attemptId: idSchema,
  decision: z.enum([CLAIM_DECISIONS.APPROVE, CLAIM_DECISIONS.REJECT]),
  reviewNotes: z.string().trim().max(500).optional(),
});

const manualMatchActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.MANUAL_MATCH),
  lostReportId: idSchema,
  foundReportId: idSchema,
});

const resolveFlagActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.RESOLVE_FLAG),
  flagId: idSchema,
  flagStatus: z.enum(FLAG_RESOLUTIONS),
});

const updateUserActionSchema = z
  .object({
    action: z.literal(ADMIN_ACTIONS.UPDATE_USER),
    userId: idSchema,
    role: z.enum(ROLE_VALUES).optional(),
    isSuspended: z.boolean().optional(),
  })
  .refine(
    (v) => v.role !== undefined || v.isSuspended !== undefined,
    "Provide a new role or suspension status"
  );

const createLocationActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.CREATE_LOCATION),
  name: adminLabelSchema("Location name", 80),
  zone: adminLabelSchema("Zone", 60),
  buildingCode: z
    .string()
    .trim()
    .max(12, "Building code must be 12 characters or less")
    .regex(/^[A-Za-z0-9-]*$/, "Building code may only contain letters, digits and dashes")
    .optional(),
  isSafeHub: z.boolean().default(false),
});

const toggleLocationActionSchema = z.object({
  action: z.literal(ADMIN_ACTIONS.TOGGLE_LOCATION),
  locationId: idSchema,
  isSafeHub: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

/** Body of `POST /api/admin/action`: one strictly-typed variant per action. */
export const adminActionSchema = z.discriminatedUnion(
  "action",
  [
    moderateReportActionSchema,
    reviewClaimActionSchema,
    manualMatchActionSchema,
    resolveFlagActionSchema,
    updateUserActionSchema,
    createLocationActionSchema,
    toggleLocationActionSchema,
  ],
  { error: "Unsupported admin action" }
);

/** Parsed (server-side) admin action, with defaults applied. */
export type AdminActionInput = z.infer<typeof adminActionSchema>;
/** Admin action payload as sent by the browser (defaults optional). */
export type AdminActionRequest = z.input<typeof adminActionSchema>;
