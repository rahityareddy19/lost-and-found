import type { ZodType } from "zod";
import type { CampusLocNode } from "@/components/campus-map";
import type { IntakeAnalysisResult } from "@/lib/agents/types";

/** Which side of the lost & found exchange a report wizard captures. */
export type ReportKind = "lost" | "found";

/** Flat wizard form state: every value is a text/select value or a checkbox. */
export type ReportFormValues = Record<string, string | boolean>;

/** First validation message per field, keyed by request-body field name. */
export type FieldErrors = Partial<Record<string, string>>;

/** Snapshot of the last failed "Continue" or submit, rendered by the error summary. */
export interface ValidationAttempt {
  errors: FieldErrors;
  /** Problem that is not tied to one field (auth, network, server rejection). */
  formError: string | null;
}

/** Two-way binding between one form field and the control that edits it. */
export interface FieldBinding<TValue> {
  /** Request-body field name; also drives the control's DOM id and error lookup. */
  name: string;
  value: TValue;
  onChange: (value: TValue) => void;
}

/** Creates type-safe bindings for the fields of one wizard form. */
export type FieldBinder<TForm extends ReportFormValues> = <K extends keyof TForm & string>(
  name: K
) => FieldBinding<TForm[K]>;

/** Field name of the uploaded photo list (kept outside the text form state). */
export const IMAGES_FIELD = "images";

export interface ReportStepConfig<TForm extends ReportFormValues> {
  title: string;
  /** Fields validated before the user may leave this step. */
  fields: ReadonlyArray<(keyof TForm & string) | typeof IMAGES_FIELD>;
}

/** Demo account offered to signed-out visitors so the flow can be tried instantly. */
export interface DemoPersona {
  id: "maya" | "alex";
  buttonLabel: string;
  signedInAs: string;
}

/** Campus data the wizard needs from `/api/meta`. */
export interface CampusMeta {
  locations: CampusLocNode[];
  /** Today's local calendar date (YYYY-MM-DD); empty until loaded in the browser. */
  today: string;
}

/** Subset of the Intake Agent analysis shown as a live preview. */
export type IntakePreview = Pick<
  IntakeAnalysisResult,
  "summary" | "descriptionSuggestion" | "completenessScore"
>;

export interface SubmittedReportSummary {
  id: string;
  reportCode: string;
  title: string;
  aiSummary: string | null;
}

/** Public fields of the report on the other side of a match. */
export interface MatchedReportSummary {
  id: string;
  title: string;
  publicAreaLabel: string;
}

interface SubmittedMatchBase {
  id: string;
  overallScore: number;
  confidenceLabel: string;
}

/** `POST /api/reports/lost` success body. */
export interface LostReportSubmitResponse {
  report: SubmittedReportSummary;
  matches: Array<SubmittedMatchBase & { foundReport: MatchedReportSummary }>;
}

/** `POST /api/reports/found` success body. */
export interface FoundReportSubmitResponse {
  report: SubmittedReportSummary;
  matches: Array<SubmittedMatchBase & { lostReport: MatchedReportSummary }>;
}

export interface SubmittedMatchView extends SubmittedMatchBase {
  counterpart: MatchedReportSummary;
}

/** Kind-agnostic view of a successful submission, rendered by the result screen. */
export interface SubmittedReportView {
  report: SubmittedReportSummary;
  matches: SubmittedMatchView[];
}

/** Everything that differs between the lost and found wizards. */
export interface ReportWizardConfig<TForm extends ReportFormValues, TResponse> {
  kind: ReportKind;
  /** Page `<h1>`. */
  heading: string;
  endpoint: string;
  /** Server schema for the request body, reused for client-side step validation. */
  schema: ZodType;
  steps: ReadonlyArray<ReportStepConfig<TForm>>;
  initialForm: TForm;
  /** Seeds the date and campus location once `/api/meta` has loaded. */
  applyMetaDefaults: (form: TForm, meta: CampusMeta) => TForm;
  toResultView: (response: TResponse) => SubmittedReportView;
  successToast: (view: SubmittedReportView) => { title: string; description: string };
  demoPersona: DemoPersona;
  submitLabel: string;
  submittingLabel: string;
  submitErrorFallback: string;
}
