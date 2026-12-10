import type { RecoveryStage } from "@/lib/constants";
import { isRecoveryStage, recoveryStageIndex } from "@/lib/state-machines";

/** Recovery case as returned by `GET /api/recovery`. */
export interface RecoveryCaseRow {
  id: string;
  caseCode: string;
  ownerId: string;
  finderId: string;
  stage: string;
  handoverLocation: string | null;
  handoverTime: string | null;
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  rating: number | null;
  feedback: string | null;
  owner: { id: string; name: string };
  finder: { id: string; name: string };
  match: {
    id: string;
    /** Match status; ownership counts as verified once it is VERIFIED/RECOVERED. */
    status: string;
    lostReport: { id: string; title: string; reportCode: string };
    foundReport: {
      id: string;
      title: string;
      reportCode: string;
      custodyLocation: string;
    };
  };
}

export interface SafeHub {
  id: string;
  name: string;
  zone: string;
  buildingCode?: string | null;
  description?: string | null;
}

export interface RecoveryResponse {
  cases?: RecoveryCaseRow[];
  safeHubs?: SafeHub[];
}

/** Body accepted by `PATCH /api/recovery/[id]` (see `recoveryUpdateSchema`). */
export interface RecoveryUpdate {
  stage?: RecoveryStage;
  handoverLocation?: string;
  handoverTime?: string;
  confirmHandover?: boolean;
  rating?: number;
  feedback?: string;
}

/** Outcome of a recovery update, so cards can show errors inline. */
export interface UpdateResult {
  ok: boolean;
  message: string;
}

export type UpdateCase = (
  caseId: string,
  update: RecoveryUpdate,
  successMessage: string
) => Promise<UpdateResult>;

export const RECOVERY_STAGE_LABELS: Record<RecoveryStage, string> = {
  MATCH_IDENTIFIED: "Match Identified",
  VERIFICATION_PENDING: "Verification Pending",
  OWNERSHIP_VERIFIED: "Ownership Verified",
  HANDOVER_ARRANGED: "Handover Arranged",
  ITEM_RETURNED: "Item Returned",
  CASE_CLOSED: "Case Closed",
};

/** Index of `stage` in the ordered stage list (-1 when unknown). */
export function stageIndex(stage: string): number {
  return isRecoveryStage(stage) ? recoveryStageIndex(stage) : -1;
}

/** Fallback hub when the campus has no Safe Hubs configured. */
export const DEFAULT_SAFE_HUB = "Main Campus Security Desk";
/** Demo-friendly default so a handover plan can be saved in one click. */
export const DEFAULT_HANDOVER_TIME = "Tomorrow at 2:00 PM";
export const HANDOVER_TIME_MAX_LENGTH = 120;
export const FEEDBACK_MAX_LENGTH = 600;
export const MAX_RATING = 5;

/** Element id used for `/recovery#case-<id>` deep links. */
export function caseAnchorId(caseId: string): string {
  return `case-${caseId}`;
}
