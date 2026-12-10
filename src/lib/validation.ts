import { z } from "zod";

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

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100),
  institutionId: z.string().min(1, "Please select a campus or institution"),
  phone: z
    .string()
    .trim()
    .max(25)
    .optional()
    .or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

export const uploadedImageInputSchema = z.object({
  url: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  aiTags: z.array(z.string()).optional(),
  aiColor: z.string().optional(),
  aiCategory: z.string().optional(),
  aiBrand: z.string().optional(),
  aiSummary: z.string().optional(),
});

export const lostReportSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  category: z.string().min(2, "Category is required"),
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
  dateLost: z.string().min(1, "Date lost is required"),
  timeLost: z.string().trim().max(40).optional().or(z.literal("")),
  campusLocationId: z.string().min(1, "Campus location is required"),
  locationDetails: z.string().trim().max(300).optional().or(z.literal("")),
  preferredContact: z.enum(["IN_APP", "EMAIL", "PHONE"]).default("IN_APP"),
  shareContactConsent: z.boolean().default(false),
  rewardInfo: z.string().trim().max(160).optional().or(z.literal("")),
  images: z.array(uploadedImageInputSchema).max(5).default([]),
});

export const foundReportSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  category: z.string().min(2, "Category is required"),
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
  dateFound: z.string().min(1, "Date found is required"),
  timeFound: z.string().trim().max(40).optional().or(z.literal("")),
  campusLocationId: z.string().min(1, "Campus location is required"),
  locationDetails: z.string().trim().max(300).optional().or(z.literal("")),
  custodyLocation: z
    .string()
    .trim()
    .min(2, "Current custody location is required")
    .max(200),
  handoverPreference: z
    .string()
    .trim()
    .min(2, "Safe handover preference is required")
    .max(240),
  canDeliverToSecurity: z.boolean().default(true),
  images: z.array(uploadedImageInputSchema).max(5).default([]),
});

export const verificationSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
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
  stage: z
    .enum([
      "MATCH_IDENTIFIED",
      "VERIFICATION_PENDING",
      "OWNERSHIP_VERIFIED",
      "HANDOVER_ARRANGED",
      "ITEM_RETURNED",
      "CASE_CLOSED",
    ])
    .optional(),
  handoverLocation: z.string().trim().max(200).optional(),
  handoverTime: z.string().trim().max(120).optional(),
  confirmHandover: z.boolean().optional(),
  proofImageUrl: z.string().max(500).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  feedback: z.string().trim().max(600).optional(),
  notes: z.string().trim().max(600).optional(),
});

export const flagReportSchema = z.object({
  reportType: z.enum(["LOST", "FOUND"]),
  reportId: z.string().min(1),
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(500).optional(),
});

export const matchWeightsSchema = z.object({
  image: z.number().min(0).max(100),
  category: z.number().min(0).max(100),
  colorBrand: z.number().min(0).max(100),
  description: z.number().min(0).max(100),
  time: z.number().min(0).max(100),
  location: z.number().min(0).max(100),
  distinctive: z.number().min(0).max(100),
});
