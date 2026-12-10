import { VERIFICATION_OUTCOME, type VerificationOutcome } from "@/lib/constants";

export interface VerificationQuestion {
  id: string;
  questionText: string;
  hint: string | null;
  orderIndex: number;
}

export interface VerificationAttempt {
  id: string;
  score: number;
  outcome: string;
  aiEvaluation: string;
  reviewNotes?: string | null;
  createdAt: string;
}

export interface RecoveryCaseSummary {
  id: string;
  caseCode?: string;
  stage?: string;
}

/** `GET /api/verify/[matchId]` (expected answers are never sent to clients). */
export interface VerifyResponse {
  match: {
    id: string;
    status: string;
    foundReport: { id: string; title: string; publicAreaLabel: string };
    recoveryCase: RecoveryCaseSummary | null;
  };
  questions: VerificationQuestion[];
  attempts: VerificationAttempt[];
  /** True only for the lost-report owner while the match accepts attempts. */
  canSubmit?: boolean;
}

/** `POST /api/verify/[matchId]` result. */
export interface VerifySubmitResponse {
  attempt: VerificationAttempt;
  recoveryCase: RecoveryCaseSummary | null;
  matchStatus?: string;
}

export interface VerificationAnswer {
  questionId: string;
  answer: string;
}

/** Mirrors `verificationSubmitSchema` in src/lib/validation.ts. */
export const ANSWER_MAX_LENGTH = 400;

export const OUTCOME_COPY: Record<VerificationOutcome, { label: string; guidance: string }> = {
  [VERIFICATION_OUTCOME.VERIFIED]: {
    label: "Verified",
    guidance: "Ownership confirmed. You can now coordinate a safe handover.",
  },
  [VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW]: {
    label: "Needs staff review",
    guidance: "Campus Safety staff will review your answers and follow up.",
  },
  [VERIFICATION_OUTCOME.NOT_VERIFIED]: {
    label: "Not verified",
    guidance: "Your answers did not match closely enough. Add more specific private details.",
  },
};

/** Human-readable outcome; falls back to the raw value for unknown outcomes. */
export function outcomeLabel(outcome: string): string {
  return outcome in OUTCOME_COPY
    ? OUTCOME_COPY[outcome as VerificationOutcome].label
    : outcome.replace(/_/g, " ").toLowerCase();
}
