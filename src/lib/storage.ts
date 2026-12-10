import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface StoredFileResult {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

function getUploadDir(): string {
  const rel = process.env.UPLOAD_DIR || "public/uploads";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), rel);
}

/**
 * Storage abstraction: validates MIME type and size, generates a non-guessable
 * filename without user path traversal, and stores locally in public/uploads.
 * On read-only serverless platforms (e.g. Vercel), falls back cleanly to an
 * inline base64 data URI so uploaded images persist across invocations.
 */
export async function saveUploadedImage(file: File): Promise<StoredFileResult> {
  const ext = ALLOWED_MIME_TYPES[file.type];
  if (!ext) {
    throw new Error(
      "Unsupported file type. Only JPEG, PNG, WebP, and GIF images are allowed."
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }

  const safeOriginalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const isServerless = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
  if (!isServerless) {
    try {
      const uploadDir = getUploadDir();
      await fs.mkdir(uploadDir, { recursive: true });

      const safeId = crypto.randomUUID();
      const safeFileName = `${safeId}${ext}`;
      const targetPath = path.join(/*turbopackIgnore: true*/ uploadDir, safeFileName);

      if (!targetPath.startsWith(uploadDir)) {
        throw new Error("Invalid file storage path.");
      }

      await fs.writeFile(targetPath, buffer);
      return {
        url: `/uploads/${safeFileName}`,
        fileName: safeOriginalName,
        mimeType: file.type,
        sizeBytes: file.size,
      };
    } catch {
      // Fall through to data URI if filesystem is read-only
    }
  }

  return {
    url: `data:${file.type};base64,${buffer.toString("base64")}`,
    fileName: safeOriginalName,
    mimeType: file.type,
    sizeBytes: file.size,
  };
}
