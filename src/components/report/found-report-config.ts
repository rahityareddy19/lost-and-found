import { ITEM_CATEGORIES, type ItemCategory } from "@/lib/constants";
import { foundReportSchema } from "@/lib/validation";
import type { FoundReportSubmitResponse, ReportWizardConfig } from "./report-types";

/** Found-item wizard state; mirrors the `POST /api/reports/found` body (minus images). */
export type FoundReportForm = {
  title: string;
  category: ItemCategory;
  description: string;
  brand: string;
  color: string;
  visibleDetails: string;
  privateVerification: string;
  dateFound: string;
  timeFound: string;
  campusLocationId: string;
  locationDetails: string;
  custodyLocation: string;
  handoverPreference: string;
  canDeliverToSecurity: boolean;
};

const DEFAULT_TIME_FOUND = "5:00 PM";
const DEFAULT_CUSTODY_LOCATION = "With finder (stored safely)";
const DEFAULT_HANDOVER_PREFERENCE = "Meet at Main Campus Security Desk or Student Union";

export const FOUND_REPORT_CONFIG: ReportWizardConfig<FoundReportForm, FoundReportSubmitResponse> = {
  kind: "found",
  heading: "Report a Found Item",
  endpoint: "/api/reports/found",
  schema: foundReportSchema,
  steps: [
    {
      title: "Found Item & Private Verification",
      fields: [
        "title",
        "category",
        "color",
        "brand",
        "visibleDetails",
        "description",
        "privateVerification",
      ],
    },
    {
      title: "Date & Location Found",
      fields: ["dateFound", "timeFound", "campusLocationId", "locationDetails"],
    },
    { title: "Photos", fields: ["images"] },
    {
      title: "Custody & Handover",
      fields: ["custodyLocation", "handoverPreference", "canDeliverToSecurity"],
    },
  ],
  initialForm: {
    title: "",
    category: ITEM_CATEGORIES[0],
    description: "",
    brand: "",
    color: "",
    visibleDetails: "",
    privateVerification: "",
    dateFound: "",
    timeFound: DEFAULT_TIME_FOUND,
    campusLocationId: "",
    locationDetails: "",
    custodyLocation: DEFAULT_CUSTODY_LOCATION,
    handoverPreference: DEFAULT_HANDOVER_PREFERENCE,
    canDeliverToSecurity: true,
  },
  applyMetaDefaults: (form, { today, locations }) => ({
    ...form,
    dateFound: form.dateFound || today,
    campusLocationId: form.campusLocationId || (locations[0]?.id ?? ""),
  }),
  toResultView: ({ report, matches }) => ({
    report,
    matches: matches.map(({ lostReport, ...match }) => ({ ...match, counterpart: lostReport })),
  }),
  successToast: ({ report, matches }) => ({
    title: `Found report ${report.reportCode} published!`,
    description: `Matching Agent found ${matches.length} possible lost report(s).`,
  }),
  demoPersona: {
    id: "alex",
    buttonLabel: "Quick Demo Sign-In (Alex)",
    signedInAs: "Alex Rivera (Demo Finder)",
  },
  submitLabel: "Submit Found Report",
  submittingLabel: "Logging Found Item...",
  submitErrorFallback: "Could not submit found item report.",
};
