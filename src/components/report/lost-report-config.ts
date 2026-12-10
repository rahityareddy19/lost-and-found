import type { IntakePreviewInput } from "@/hooks/report-intake-preview";
import { ITEM_CATEGORIES, type ItemCategory, type PreferredContact } from "@/lib/constants";
import { lostReportSchema } from "@/lib/validation";
import type { LostReportSubmitResponse, ReportWizardConfig } from "./report-types";

/** Lost-item wizard state; mirrors the `POST /api/reports/lost` body (minus images). */
export type LostReportForm = {
  title: string;
  category: ItemCategory;
  description: string;
  brand: string;
  model: string;
  color: string;
  distinctiveMarks: string;
  approxValue: string;
  privateNotes: string;
  dateLost: string;
  timeLost: string;
  campusLocationId: string;
  locationDetails: string;
  preferredContact: PreferredContact;
  shareContactConsent: boolean;
  rewardInfo: string;
};

const DEFAULT_TIME_LOST = "2:00 PM";

export const LOST_REPORT_CONFIG: ReportWizardConfig<LostReportForm, LostReportSubmitResponse> = {
  kind: "lost",
  heading: "Report a Lost Item",
  endpoint: "/api/reports/lost",
  schema: lostReportSchema,
  steps: [
    {
      title: "Item Details",
      fields: [
        "title",
        "category",
        "color",
        "brand",
        "model",
        "description",
        "distinctiveMarks",
        "approxValue",
      ],
    },
    {
      title: "Date & Location",
      fields: ["dateLost", "timeLost", "campusLocationId", "locationDetails"],
    },
    { title: "Image Upload", fields: ["images"] },
    {
      title: "Contact & Privacy",
      fields: ["preferredContact", "shareContactConsent", "privateNotes", "rewardInfo"],
    },
  ],
  initialForm: {
    title: "",
    category: ITEM_CATEGORIES[0],
    description: "",
    brand: "",
    model: "",
    color: "",
    distinctiveMarks: "",
    approxValue: "",
    privateNotes: "",
    dateLost: "",
    timeLost: DEFAULT_TIME_LOST,
    campusLocationId: "",
    locationDetails: "",
    preferredContact: "IN_APP",
    shareContactConsent: false,
    rewardInfo: "",
  },
  applyMetaDefaults: (form, { today, locations }) => ({
    ...form,
    dateLost: form.dateLost || today,
    campusLocationId: form.campusLocationId || (locations[0]?.id ?? ""),
  }),
  toResultView: ({ report, matches }) => ({
    report,
    matches: matches.map(({ foundReport, ...match }) => ({ ...match, counterpart: foundReport })),
  }),
  successToast: ({ report, matches }) => ({
    title: `Report ${report.reportCode} submitted!`,
    description: `Matching Agent found ${matches.length} potential match(es).`,
  }),
  demoPersona: {
    id: "maya",
    buttonLabel: "Quick Demo Sign-In (Maya)",
    signedInAs: "Maya Lin (Demo)",
  },
  submitLabel: "Submit Lost Report",
  submittingLabel: "Submitting & Matching...",
  submitErrorFallback: "Could not submit lost item report.",
};

/** The item fields the Intake Agent analyses; private notes and contact data are excluded. */
export function toIntakePreviewInput(form: LostReportForm): IntakePreviewInput {
  return {
    title: form.title,
    category: form.category,
    description: form.description,
    brand: form.brand,
    model: form.model,
    color: form.color,
    distinctiveMarks: form.distinctiveMarks,
  };
}
