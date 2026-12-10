import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { MAX_IMAGES_PER_REPORT, MAX_UPLOAD_BYTES } from "@/lib/constants";
import { isServerless } from "@/lib/env";
import { HttpError, badRequest } from "@/lib/errors";

/**
 * Image storage. Uploads are identified by their magic bytes (never the
 * client-supplied MIME type or filename), written under a random UUID name
 * inside the upload directory, and fall back to an inline data URI on
 * read-only serverless filesystems.
 */

export type ImageMimeType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

export interface DetectedImageType {
  mimeType: ImageMimeType;
  extension: ".jpg" | ".png" | ".gif" | ".webp";
}

/** Largest combined size of one upload request (every image at its cap). */
export const MAX_TOTAL_UPLOAD_BYTES = MAX_IMAGES_PER_REPORT * MAX_UPLOAD_BYTES;

const HTTP_PAYLOAD_TOO_LARGE = 413;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const MAX_STORED_FILE_NAME_LENGTH = 80;
const FALLBACK_FILE_NAME = "image";
const DEFAULT_UPLOAD_DIR = "public/uploads";
/** Public URL prefix for files written to the upload directory. */
const UPLOAD_URL_PREFIX = "/uploads";

const asciiBytes = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0));

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const GIF87A_SIGNATURE = asciiBytes("GIF87a");
const GIF89A_SIGNATURE = asciiBytes("GIF89a");
const RIFF_SIGNATURE = asciiBytes("RIFF");
const WEBP_SIGNATURE = asciiBytes("WEBP");
/** "WEBP" follows the 4-byte RIFF tag and 4-byte chunk size. */
const WEBP_SIGNATURE_OFFSET = 8;

/** Browsers occasionally report non-standard aliases for JPEG. */
const MIME_ALIASES: Record<string, ImageMimeType> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
};

function hasBytesAt(buffer: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (buffer.length < offset + signature.length) return false;
  return signature.every((byte, i) => buffer[offset + i] === byte);
}

/**
 * Identifies JPEG, PNG, GIF or WebP data from its leading magic bytes.
 * Returns null for anything else (including SVG, HTML and truncated files).
 */
export function detectImageType(buffer: Uint8Array): DetectedImageType | null {
  if (hasBytesAt(buffer, JPEG_SIGNATURE)) return { mimeType: "image/jpeg", extension: ".jpg" };
  if (hasBytesAt(buffer, PNG_SIGNATURE)) return { mimeType: "image/png", extension: ".png" };
  if (hasBytesAt(buffer, GIF87A_SIGNATURE) || hasBytesAt(buffer, GIF89A_SIGNATURE)) {
    return { mimeType: "image/gif", extension: ".gif" };
  }
  if (
    hasBytesAt(buffer, RIFF_SIGNATURE) &&
    hasBytesAt(buffer, WEBP_SIGNATURE, WEBP_SIGNATURE_OFFSET)
  ) {
    return { mimeType: "image/webp", extension: ".webp" };
  }
  return null;
}

/** Reduces a client filename to a safe display label (never used as a path). */
export function sanitizeFileName(name: string): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, MAX_STORED_FILE_NAME_LENGTH);
  return safe || FALLBACK_FILE_NAME;
}

export interface ImageUploadInput {
  /** File contents, read exactly once by the caller. */
  data: Buffer;
  originalName: string;
  /** MIME type claimed by the client; must agree with the sniffed type when present. */
  declaredMimeType: string;
}

export interface StoredFileResult {
  url: string;
  fileName: string;
  mimeType: ImageMimeType;
  sizeBytes: number;
}

/**
 * Validates size and content of one image. Throws a 400/413 `HttpError` for
 * empty, oversized, unsupported or mislabelled files.
 */
export function validateImageUpload(input: ImageUploadInput): DetectedImageType {
  const size = input.data.byteLength;
  if (size === 0) throw badRequest("Image file is empty.");
  if (size > MAX_UPLOAD_BYTES) {
    throw new HttpError(
      HTTP_PAYLOAD_TOO_LARGE,
      `Each image must be ${MAX_UPLOAD_BYTES / BYTES_PER_MEGABYTE} MB or smaller.`
    );
  }

  const detected = detectImageType(input.data);
  if (!detected) {
    throw badRequest("Unsupported file type. Only JPEG, PNG, WebP, and GIF images are allowed.");
  }

  const declared = input.declaredMimeType.trim().toLowerCase();
  const normalisedDeclared = MIME_ALIASES[declared] ?? declared;
  if (normalisedDeclared && normalisedDeclared !== detected.mimeType) {
    throw badRequest("File contents do not match the declared image type.");
  }
  return detected;
}

function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim() || DEFAULT_UPLOAD_DIR;
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

/**
 * Writes the bytes under a random UUID name. Returns the public URL, or null
 * when the filesystem is not writable so the caller can fall back.
 */
async function writeToUploadDir(data: Buffer, extension: string): Promise<string | null> {
  const uploadDir = getUploadDir();
  const storedName = `${crypto.randomUUID()}${extension}`;
  const targetPath = path.join(/*turbopackIgnore: true*/ uploadDir, storedName);
  if (!targetPath.startsWith(uploadDir + path.sep)) {
    throw new Error("Resolved upload path escaped the upload directory.");
  }

  try {
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(targetPath, data, { flag: "wx" });
    return `${UPLOAD_URL_PREFIX}/${storedName}`;
  } catch (err) {
    console.warn("[storage] Upload directory not writable; storing image inline.", err);
    return null;
  }
}

/**
 * Validates and stores one image. Local deployments write to `UPLOAD_DIR`
 * (default `public/uploads`); serverless platforms, or a failed write,
 * return an inline base64 data URI so the image still persists with the report.
 */
export async function saveUploadedImage(input: ImageUploadInput): Promise<StoredFileResult> {
  const detected = validateImageUpload(input);
  const metadata = {
    fileName: sanitizeFileName(input.originalName),
    mimeType: detected.mimeType,
    sizeBytes: input.data.byteLength,
  };

  if (!isServerless()) {
    const url = await writeToUploadDir(input.data, detected.extension);
    if (url) return { url, ...metadata };
  }

  return {
    url: `data:${detected.mimeType};base64,${input.data.toString("base64")}`,
    ...metadata,
  };
}
