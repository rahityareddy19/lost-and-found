import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { MAX_IMAGES_PER_REPORT } from "@/lib/constants";
import { HttpError, badRequest } from "@/lib/errors";
import { enforceRateLimit, withApiHandler } from "@/lib/api-helpers";
import {
  MAX_TOTAL_UPLOAD_BYTES,
  saveUploadedImage,
  validateImageUpload,
  type ImageUploadInput,
  type StoredFileResult,
} from "@/lib/storage";
import { runImageIntelligenceAgentWithVision } from "@/lib/agents/intelligence";
import { uploadHintsSchema, type UploadHints } from "@/lib/validation";

const HTTP_PAYLOAD_TOO_LARGE = 413;
/** Allowance for multipart boundaries, part headers and the text hint fields. */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const HINT_FIELDS = ["title", "category", "color", "brand"] as const;
const TOTAL_TOO_LARGE_MESSAGE = `Uploads are limited to ${
  MAX_TOTAL_UPLOAD_BYTES / BYTES_PER_MEGABYTE
} MB per request.`;

interface AnalysedUpload extends StoredFileResult {
  aiTags: string[];
  aiColor: string;
  aiCategory: string;
  aiBrand: string;
  aiSummary: string;
}

/** Rejects obviously oversized bodies before they are parsed into memory. */
function assertDeclaredSizeWithinLimit(req: Request): void {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_TOTAL_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
    throw new HttpError(HTTP_PAYLOAD_TOO_LARGE, TOTAL_TOO_LARGE_MESSAGE);
  }
}

async function readFormData(req: Request): Promise<FormData> {
  try {
    return await req.formData();
  } catch {
    throw badRequest("Upload must be sent as multipart form data.");
  }
}

function readFiles(formData: FormData): File[] {
  const files = formData.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) throw badRequest("Please attach at least one image file.");
  if (files.length > MAX_IMAGES_PER_REPORT) {
    throw badRequest(`Maximum ${MAX_IMAGES_PER_REPORT} images per report.`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
    throw new HttpError(HTTP_PAYLOAD_TOO_LARGE, TOTAL_TOO_LARGE_MESSAGE);
  }
  return files;
}

function readHints(formData: FormData): UploadHints {
  const raw = Object.fromEntries(
    HINT_FIELDS.map((field) => {
      const value = formData.get(field);
      return [field, typeof value === "string" ? value : undefined];
    })
  );
  const parsed = uploadHintsSchema.safeParse(raw);
  if (!parsed.success) {
    throw badRequest(parsed.error.issues[0]?.message ?? "Invalid upload details.");
  }
  return parsed.data;
}

/** Reads each file into memory once and validates its bytes before anything is stored. */
async function readAndValidate(file: File): Promise<ImageUploadInput> {
  const image: ImageUploadInput = {
    data: Buffer.from(await file.arrayBuffer()),
    originalName: file.name,
    declaredMimeType: file.type,
  };
  validateImageUpload(image);
  return image;
}

async function storeAndAnalyse(
  image: ImageUploadInput,
  hints: UploadHints
): Promise<AnalysedUpload> {
  const stored = await saveUploadedImage(image);
  const analysis = await runImageIntelligenceAgentWithVision({
    fileName: stored.fileName,
    mimeType: stored.mimeType,
    imageData: image.data,
    title: hints.title,
    category: hints.category,
    color: hints.color,
    brand: hints.brand,
  });
  return {
    ...stored,
    aiTags: analysis.aiTags,
    aiColor: analysis.aiColor,
    aiCategory: analysis.aiCategory,
    aiBrand: analysis.aiBrand,
    aiSummary: analysis.aiSummary,
  };
}

/**
 * POST /api/uploads: stores up to five item photos for the signed-in user and
 * runs the Image Intelligence Agent on each. Every file is validated (size,
 * magic bytes, declared type) before any is written, so a bad file never
 * leaves partial uploads behind.
 */
export const POST = withApiHandler(async (req) => {
  const user = await requireUser();
  enforceRateLimit("upload", user.id, "Too many uploads. Please wait a few minutes and try again.");
  assertDeclaredSizeWithinLimit(req);

  const formData = await readFormData(req);
  const files = readFiles(formData);
  const hints = readHints(formData);
  const images = await Promise.all(files.map(readAndValidate));
  const uploaded = await Promise.all(images.map((image) => storeAndAnalyse(image, hints)));

  return NextResponse.json({ files: uploaded });
});
