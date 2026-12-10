/** Static marketing copy for the landing page, kept out of the JSX. */
import { Camera, MapPin, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";

export interface FeatureCopy {
  icon: LucideIcon;
  title: string;
  accent: string;
  description: string;
}

export const FEATURES: ReadonlyArray<FeatureCopy> = [
  {
    icon: Camera,
    title: "Image Intelligence",
    accent: "from-violet-500 to-indigo-500",
    description:
      "Scans uploaded photos to extract category, colors, brand cues, and visual tags automatically.",
  },
  {
    icon: Sparkles,
    title: "Smart Matching",
    accent: "from-pink-500 to-rose-500",
    description:
      "Explainable 7-factor weighted scoring across image, color, text, timestamp, and campus distance.",
  },
  {
    icon: ShieldCheck,
    title: "Ownership Verification",
    accent: "from-cyan-500 to-blue-500",
    description:
      "Asks private report questions without exposing answers—escalating uncertain cases to staff.",
  },
  {
    icon: MapPin,
    title: "Safe Recovery Coordination",
    accent: "from-amber-500 to-orange-500",
    description:
      "Privacy-safe messaging and guided handovers at staffed Campus Safe Hubs with dual confirmation.",
  },
];

export interface TestimonialCopy {
  quote: string;
  author: string;
  role: string;
}

export const TESTIMONIALS: ReadonlyArray<TestimonialCopy> = [
  {
    quote:
      "I left my MacBook on the 3rd floor of the Science Library before an exam. Within 20 minutes the Matching Agent paired my report and verified my fox sticker privately.",
    author: "Maya Lin",
    role: "Computer Science Junior",
  },
  {
    quote:
      "When I found a laptop and a wallet on campus, I didn't have to share my phone number with strangers. Verification questions and Safe Hub pickup made returning them effortless.",
    author: "Alex Rivera",
    role: "Student Volunteer Finder",
  },
  {
    quote:
      "Our security desk cut manual claim disputes in half. Staff can review borderline verifications, inspect audit trails, and export reports in one click.",
    author: "Officer Elena Vance",
    role: "Campus Safety Coordinator",
  },
];

/** Factor chips in the hero illustration, derived from the real default weights. */
export const PIPELINE_CHIPS: ReadonlyArray<string> = [
  `Image ${DEFAULT_MATCH_WEIGHTS.image}%`,
  `Category ${DEFAULT_MATCH_WEIGHTS.category}%`,
  `Location ${DEFAULT_MATCH_WEIGHTS.location}%`,
  `Time ${DEFAULT_MATCH_WEIGHTS.time}%`,
];

export interface CallToActionCopy {
  eyebrow: string;
  heading: string;
  body: string;
  primaryLabel: string;
  /** Label of the sign-in link beside the testimonials. */
  testimonialsLinkLabel: string;
}

/** Demo-specific wording is only used when demo personas are available. */
export const CALL_TO_ACTION: CallToActionCopy = DEMO_MODE_ENABLED
  ? {
      eyebrow: "Ready in seconds with preloaded demo data",
      heading: "Experience the full recovery journey now",
      body: "Jump in as a student who lost a laptop, a finder, or campus staff—no setup required.",
      primaryLabel: "Launch Demo Mode",
      testimonialsLinkLabel: "Try Interactive Demo Accounts",
    }
  : {
      eyebrow: "Private, verified and staff-supported",
      heading: "Start your recovery journey now",
      body: "Sign in with your campus account to report an item, review AI-assisted matches and arrange a safe handover.",
      primaryLabel: "Sign In",
      testimonialsLinkLabel: "Sign In to Get Started",
    };
