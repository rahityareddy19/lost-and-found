/**
 * Domain constants shared by API routes, agents, validation schemas and UI.
 *
 * SQLite (the zero-config default database) has no native enum type, so the
 * Prisma schema stores these values as strings. Centralising them here keeps
 * every route, agent and component on one typed vocabulary instead of
 * scattering string literals across the codebase.
 */

export const ROLES = {
  STUDENT: "STUDENT",
  STAFF: "STAFF",
  ADMIN: "ADMIN",
} as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];
export const ROLE_VALUES = Object.values(ROLES) as [Role, ...Role[]];

export const REPORT_STATUS = {
  OPEN: "OPEN",
  MATCHED: "MATCHED",
  IN_RECOVERY: "IN_RECOVERY",
  RESOLVED: "RESOLVED",
  ARCHIVED: "ARCHIVED",
} as const;
export type ReportStatus = (typeof REPORT_STATUS)[keyof typeof REPORT_STATUS];

export const MODERATION_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  HIDDEN: "HIDDEN",
  ARCHIVED: "ARCHIVED",
} as const;
export type ModerationStatus = (typeof MODERATION_STATUS)[keyof typeof MODERATION_STATUS];

export const MATCH_STATUS = {
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  REJECTED: "REJECTED",
  VERIFYING: "VERIFYING",
  VERIFIED: "VERIFIED",
  MANUAL_REVIEW: "MANUAL_REVIEW",
  RECOVERED: "RECOVERED",
} as const;
export type MatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

export const CONFIDENCE_LABEL = {
  STRONG: "STRONG",
  POSSIBLE: "POSSIBLE",
  WEAK: "WEAK",
} as const;
export type ConfidenceLabel = (typeof CONFIDENCE_LABEL)[keyof typeof CONFIDENCE_LABEL];

export const VERIFICATION_OUTCOME = {
  VERIFIED: "VERIFIED",
  NEEDS_MANUAL_REVIEW: "NEEDS_MANUAL_REVIEW",
  NOT_VERIFIED: "NOT_VERIFIED",
} as const;
export type VerificationOutcome = (typeof VERIFICATION_OUTCOME)[keyof typeof VERIFICATION_OUTCOME];

export const RECOVERY_STAGES = [
  "MATCH_IDENTIFIED",
  "VERIFICATION_PENDING",
  "OWNERSHIP_VERIFIED",
  "HANDOVER_ARRANGED",
  "ITEM_RETURNED",
  "CASE_CLOSED",
] as const;
export type RecoveryStage = (typeof RECOVERY_STAGES)[number];

/** Named recovery stages; the order of `RECOVERY_STAGES` is the forward direction. */
export const RECOVERY_STAGE = {
  MATCH_IDENTIFIED: "MATCH_IDENTIFIED",
  VERIFICATION_PENDING: "VERIFICATION_PENDING",
  OWNERSHIP_VERIFIED: "OWNERSHIP_VERIFIED",
  HANDOVER_ARRANGED: "HANDOVER_ARRANGED",
  ITEM_RETURNED: "ITEM_RETURNED",
  CASE_CLOSED: "CASE_CLOSED",
} as const satisfies Record<RecoveryStage, RecoveryStage>;

/** Actions on a potential match; allowed transitions live in `src/lib/state-machines.ts`. */
export const MATCH_ACTION = {
  CONFIRM: "CONFIRM",
  REJECT: "REJECT",
  START_VERIFICATION: "START_VERIFICATION",
  START_RECOVERY: "START_RECOVERY",
} as const;
export type MatchAction = (typeof MATCH_ACTION)[keyof typeof MATCH_ACTION];
export const MATCH_ACTION_VALUES = Object.values(MATCH_ACTION) as [MatchAction, ...MatchAction[]];

/** Match Center list scopes: the caller's own matches, or campus-wide (staff only). */
export const MATCH_SCOPE = { MINE: "mine", ALL: "all" } as const;
export type MatchScope = (typeof MATCH_SCOPE)[keyof typeof MATCH_SCOPE];
export const MATCH_SCOPE_VALUES = Object.values(MATCH_SCOPE) as [MatchScope, ...MatchScope[]];

/** Trust & Safety actions a participant can take on a conversation. */
export const CONVERSATION_ACTION = { BLOCK: "BLOCK", REPORT: "REPORT" } as const;
export type ConversationAction = (typeof CONVERSATION_ACTION)[keyof typeof CONVERSATION_ACTION];
export const CONVERSATION_ACTION_VALUES = Object.values(CONVERSATION_ACTION) as [
  ConversationAction,
  ...ConversationAction[],
];

/** In-app notification categories (see `Notification.type` in schema.prisma). */
export const NOTIFICATION_TYPE = {
  POTENTIAL_MATCH: "POTENTIAL_MATCH",
  VERIFICATION_REQUEST: "VERIFICATION_REQUEST",
  VERIFICATION_RESULT: "VERIFICATION_RESULT",
  MESSAGE: "MESSAGE",
  RECOVERY_UPDATE: "RECOVERY_UPDATE",
  ADMIN_REVIEW: "ADMIN_REVIEW",
} as const;
export type NotificationType = (typeof NOTIFICATION_TYPE)[keyof typeof NOTIFICATION_TYPE];
export const NOTIFICATION_TYPE_VALUES = Object.values(NOTIFICATION_TYPE) as [
  NotificationType,
  ...NotificationType[],
];
/** Notification list filter value meaning "every type". */
export const NOTIFICATION_FILTER_ALL = "ALL";

export const FLAG_STATUS = {
  OPEN: "OPEN",
  REVIEWED: "REVIEWED",
  DISMISSED: "DISMISSED",
  ACTION_TAKEN: "ACTION_TAKEN",
} as const;
export type FlagStatus = (typeof FLAG_STATUS)[keyof typeof FLAG_STATUS];

export const PREFERRED_CONTACT = ["IN_APP", "EMAIL", "PHONE"] as const;
export type PreferredContact = (typeof PREFERRED_CONTACT)[number];

export const REPORT_KINDS = ["LOST", "FOUND"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const AGENT_NAMES = {
  INTAKE: "INTAKE_AGENT",
  IMAGE: "IMAGE_AGENT",
  MATCHING: "MATCHING_AGENT",
  VERIFICATION: "VERIFICATION_AGENT",
  NOTIFICATION: "NOTIFICATION_AGENT",
  RECOVERY: "RECOVERY_AGENT",
  SAFETY: "SAFETY_AGENT",
  USER: "USER",
  ADMIN: "ADMIN",
} as const;
export type AgentName = (typeof AGENT_NAMES)[keyof typeof AGENT_NAMES];

export const ITEM_CATEGORIES = [
  "Electronics",
  "ID & Cards",
  "Bags & Backpacks",
  "Keys & Access",
  "Wallets & Cash",
  "Wearables & Jewelry",
  "Books & Stationery",
  "Water Bottles & Gear",
  "Other",
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

/** Password policy shared by signup, password reset and client-side hints. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** Upload limits enforced server-side by `src/lib/storage.ts`. */
export const MAX_IMAGES_PER_REPORT = 5;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Number of top-ranked matches returned right after a report is submitted. */
export const TOP_MATCHES_AFTER_SUBMIT = 3;

// ---------------------------------------------------------------------------
// Report lifecycle, browsing, claims and audit vocabulary (report routes)
// ---------------------------------------------------------------------------

/** Report statuses shown on the public board as still in progress. */
export const ACTIVE_REPORT_STATUSES = [
  REPORT_STATUS.OPEN,
  REPORT_STATUS.MATCHED,
  REPORT_STATUS.IN_RECOVERY,
] as const satisfies readonly ReportStatus[];

/** Report statuses that can still be matched, claimed or contacted. */
export const MATCHABLE_REPORT_STATUSES = [
  REPORT_STATUS.OPEN,
  REPORT_STATUS.MATCHED,
] as const satisfies readonly ReportStatus[];

/** Browse board tabs and sort orders accepted by `GET /api/reports`. */
export const BROWSE_TABS = ["all", "lost", "found", "resolved"] as const;
export type BrowseTab = (typeof BROWSE_TABS)[number];
export const BROWSE_SORTS = ["recent", "closest", "confidence"] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];

/** Result caps for the browse board (default page size and hard maximum). */
export const BROWSE_DEFAULT_LIMIT = 60;
export const BROWSE_MAX_LIMIT = 100;
/** Longest free-text search accepted by the browse board. */
export const SEARCH_QUERY_MAX_LENGTH = 100;
/** Largest "within N metres of a hub" radius accepted by the browse board. */
export const BROWSE_MAX_DISTANCE_METERS = 10_000;

/** What a user can do from an item page: start an ownership claim or a safe chat. */
export const CLAIM_ACTIONS = ["CLAIM", "CONTACT"] as const;
export type ClaimAction = (typeof CLAIM_ACTIONS)[number];
export const CLAIM_NOTE_MAX_LENGTH = 500;

/** Delivery channels recorded for a notification (email/push are simulated). */
export const NOTIFICATION_CHANNEL = {
  IN_APP: "IN_APP",
  EMAIL_SIMULATED: "EMAIL_SIMULATED",
  PUSH_SIMULATED: "PUSH_SIMULATED",
} as const;

/** `AuditLog.action` values written by the report and agent workflows. */
export const AUDIT_ACTIONS = {
  LOST_REPORT_CREATED: "LOST_REPORT_CREATED",
  FOUND_REPORT_CREATED: "FOUND_REPORT_CREATED",
  IMAGES_ANALYZED: "IMAGES_ANALYZED",
  MATCH_SCAN_COMPLETED: "MATCH_SCAN_COMPLETED",
  QUESTIONS_GENERATED: "QUESTIONS_GENERATED",
  CLAIM_INITIATED: "CLAIM_INITIATED",
  REPORT_FLAGGED: "REPORT_FLAGGED",
  NOTIFICATION_DISPATCHED: "NOTIFICATION_DISPATCHED",
  RECOVERY_CASE_CREATED: "RECOVERY_CASE_CREATED",
} as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

/** `AuditLog.entityType` values (Prisma model names). */
export const AUDIT_ENTITY_TYPES = {
  LOST_REPORT: "LostReport",
  FOUND_REPORT: "FoundReport",
  POTENTIAL_MATCH: "PotentialMatch",
  NOTIFICATION: "Notification",
  RECOVERY_CASE: "RecoveryCase",
  REPORT_FLAG: "ReportFlag",
} as const;

/**
 * One-click demo personas (demo mode only) mapped to their seeded accounts.
 * Shared by the demo-login route, its validation schema and the seed script.
 */
export const DEMO_PERSONA_EMAILS = {
  maya: "maya.lin@campus.edu",
  alex: "alex.rivera@campus.edu",
  jordan: "jordan.patel@campus.edu",
  samira: "samira.khan@campus.edu",
  admin: "admin@campus.edu",
} as const;
export type DemoPersona = keyof typeof DEMO_PERSONA_EMAILS;
export const DEMO_PERSONAS = Object.keys(DEMO_PERSONA_EMAILS) as [DemoPersona, ...DemoPersona[]];

const MINUTE_MS = 60 * 1000;

/**
 * Sliding-window rate-limit budgets, keyed by operation. Keeping them in one
 * table documents the abuse model and keeps routes free of magic numbers.
 */
export const RATE_LIMITS = {
  login: { limit: 10, windowMs: 5 * MINUTE_MS },
  loginIp: { limit: 40, windowMs: 5 * MINUTE_MS },
  signup: { limit: 5, windowMs: 15 * MINUTE_MS },
  passwordReset: { limit: 5, windowMs: 15 * MINUTE_MS },
  emailVerify: { limit: 10, windowMs: 15 * MINUTE_MS },
  demoLogin: { limit: 30, windowMs: 5 * MINUTE_MS },
  upload: { limit: 20, windowMs: 10 * MINUTE_MS },
  intakePreview: { limit: 60, windowMs: 5 * MINUTE_MS },
  report: { limit: 12, windowMs: 10 * MINUTE_MS },
  claim: { limit: 8, windowMs: 15 * MINUTE_MS },
  verification: { limit: 4, windowMs: 15 * MINUTE_MS },
  /** Global cap per match across all claimants, so answers cannot be brute-forced. */
  verificationMatch: { limit: 10, windowMs: 60 * MINUTE_MS },
  matchAction: { limit: 30, windowMs: 5 * MINUTE_MS },
  recoveryUpdate: { limit: 30, windowMs: 5 * MINUTE_MS },
  conversationSafety: { limit: 10, windowMs: 15 * MINUTE_MS },
  message: { limit: 30, windowMs: 5 * MINUTE_MS },
  flag: { limit: 10, windowMs: 15 * MINUTE_MS },
  matchTuning: { limit: 60, windowMs: 5 * MINUTE_MS },
  adminAction: { limit: 120, windowMs: 5 * MINUTE_MS },
} as const satisfies Record<string, { limit: number; windowMs: number }>;
export type RateLimitName = keyof typeof RATE_LIMITS;
