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
 * Can be swapped for S3/GCS/Cloudinary without changing callers.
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

  const uploadDir = getUploadDir();
  await fs.mkdir(uploadDir, { recursive: true });

  const safeId = crypto.randomUUID();
  const safeFileName = `${safeId}${ext}`;
  const targetPath = path.join(/*turbopackIgnore: true*/ uploadDir, safeFileName);

  // Path traversal defense-in-depth
  if (!targetPath.startsWith(uploadDir)) {
    throw new Error("Invalid file storage path.");
  }

  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(targetPath, Buffer.from(arrayBuffer));

  return {
    url: `/uploads/${safeFileName}`,
    fileName: file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80),
    mimeType: file.type,
    sizeBytes: file.size,
  };
}
