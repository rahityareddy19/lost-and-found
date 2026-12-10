"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { ItemImage } from "@/components/item-image";
import { useToast } from "@/components/toast-provider";
import { focusRingClassName } from "@/components/ui";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { MAX_IMAGES_PER_REPORT, MAX_UPLOAD_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** An uploaded photo plus the Image Intelligence Agent's analysis of it. */
export interface UploadedImageMeta {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  aiTags?: string[];
  aiColor?: string;
  aiCategory?: string;
  aiBrand?: string;
  aiSummary?: string;
}

/** Item details sent alongside uploads so the agent can cross-check the photo. */
export interface ImageContextHints {
  title?: string;
  category?: string;
  color?: string;
  brand?: string;
}

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const MAX_UPLOAD_MEGABYTES = MAX_UPLOAD_BYTES / (1024 * 1024);
const MAX_VISIBLE_TAGS = 4;
const THUMBNAIL_SIZE_PX = 80;
const REMOVE_BUTTON_SELECTOR = "[data-remove-photo]";

type StatusTone = "info" | "success" | "error";

interface UploadStatus {
  tone: StatusTone;
  message: string;
}

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  info: "text-slate-600 dark:text-slate-400",
  success: "text-emerald-800 dark:text-emerald-300",
  error: "text-rose-700 dark:text-rose-300",
};

function photoCount(count: number): string {
  return `${count} ${count === 1 ? "photo" : "photos"}`;
}

function isAcceptedType(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);
}

/** Splits a selection into uploadable files and per-file rejection reasons. */
function screenFiles(files: File[]): {
  accepted: File[];
  rejected: Array<{ title: string; description: string }>;
} {
  const accepted: File[] = [];
  const rejected: Array<{ title: string; description: string }> = [];
  for (const file of files) {
    if (!isAcceptedType(file.type)) {
      rejected.push({
        title: `Unsupported format: ${file.name}`,
        description: "Upload JPEG, PNG, WebP, or GIF images.",
      });
    } else if (file.size > MAX_UPLOAD_BYTES) {
      rejected.push({
        title: `File too large: ${file.name}`,
        description: `Each image must be ${MAX_UPLOAD_MEGABYTES} MB or smaller.`,
      });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}

/** Only these hint fields are sent, even if the caller passes a wider object. */
const CONTEXT_HINT_KEYS = ["title", "category", "color", "brand"] as const satisfies ReadonlyArray<
  keyof ImageContextHints
>;

function buildUploadForm(files: File[], hints: ImageContextHints): FormData {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  for (const key of CONTEXT_HINT_KEYS) {
    const value = hints[key];
    if (value) form.append(key, value);
  }
  return form;
}

export interface ImageUploaderProps {
  images: UploadedImageMeta[];
  onChange: (next: UploadedImageMeta[]) => void;
  contextHints: ImageContextHints;
}

/**
 * Photo picker with drag & drop. A real button opens the file dialog, upload
 * progress and results are announced in a status region, and focus moves to
 * a sensible neighbour after a photo is removed.
 */
export function ImageUploader({
  images,
  onChange,
  contextHints,
}: ImageUploaderProps): React.ReactElement {
  const { toast } = useToast();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const browseButtonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusAfterRemoval = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<UploadStatus | null>(null);

  const atLimit = images.length >= MAX_IMAGES_PER_REPORT;
  const pickerUnavailable = uploading || atLimit;

  // After a removal, focus the remove button now at the same position (or the
  // previous one), falling back to the browse button when no photos remain.
  useEffect(() => {
    const target = focusAfterRemoval.current;
    if (target === null) return;
    focusAfterRemoval.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(REMOVE_BUTTON_SELECTOR);
    (buttons?.[target] ?? browseButtonRef.current)?.focus();
  }, [images]);

  async function uploadFiles(fileList: FileList | null): Promise<void> {
    if (!fileList || fileList.length === 0 || uploading) return;

    const { accepted, rejected } = screenFiles(Array.from(fileList));
    for (const reason of rejected) toast({ type: "error", ...reason });
    if (accepted.length === 0) {
      setStatus({ tone: "error", message: `${photoCount(rejected.length)} could not be added.` });
      return;
    }

    const remaining = MAX_IMAGES_PER_REPORT - images.length;
    if (accepted.length > remaining) {
      const message = `You can add ${photoCount(remaining)} more (maximum ${MAX_IMAGES_PER_REPORT} per report).`;
      setStatus({ tone: "error", message });
      toast({ type: "warning", title: `Maximum ${MAX_IMAGES_PER_REPORT} images per report` });
      return;
    }

    setUploading(true);
    setStatus({ tone: "info", message: `Uploading and analysing ${photoCount(accepted.length)}…` });
    try {
      const data = await apiFetch<{ files: UploadedImageMeta[] }>("/api/uploads", {
        method: "POST",
        body: buildUploadForm(accepted, contextHints),
      });
      const next = [...images, ...data.files];
      onChange(next);
      setStatus({
        tone: "success",
        message: `Analyzed ${photoCount(data.files.length)}. ${next.length} of ${MAX_IMAGES_PER_REPORT} attached.`,
      });
      toast({
        type: "success",
        title: `Analyzed ${data.files.length} image(s)`,
        description: "Image Intelligence Agent extracted visual tags.",
      });
    } catch (err) {
      const message = getErrorMessage(err, "Could not upload the photos. Please try again.");
      setStatus({ tone: "error", message: `Upload failed: ${message}` });
      toast({ type: "error", title: "Upload failed", description: message });
    } finally {
      setUploading(false);
    }
  }

  function openPicker(): void {
    if (!pickerUnavailable) inputRef.current?.click();
  }

  function removeImage(index: number): void {
    const removed = images[index];
    const next = images.filter((_, i) => i !== index);
    focusAfterRemoval.current = next.length === 0 ? -1 : Math.min(index, next.length - 1);
    onChange(next);
    setStatus({
      tone: "info",
      message: `Removed ${removed.fileName}. ${next.length} of ${MAX_IMAGES_PER_REPORT} photos attached.`,
    });
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void uploadFiles(event.dataTransfer.files);
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed text-center motion-safe:transition",
          dragging
            ? "border-pink-500 bg-pink-500/10"
            : "border-slate-300 hover:border-violet-500 hover:bg-violet-500/5 dark:border-white/20"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          tabIndex={-1}
          className="hidden"
          onChange={(event) => {
            void uploadFiles(event.target.files);
            // Allow choosing the same file again after removing it.
            event.target.value = "";
          }}
        />
        <button
          ref={browseButtonRef}
          type="button"
          onClick={openPicker}
          aria-describedby={hintId}
          aria-disabled={pickerUnavailable || undefined}
          className={cn(
            "flex w-full flex-col items-center rounded-2xl px-8 pt-8 pb-2",
            pickerUnavailable ? "cursor-not-allowed" : "cursor-pointer",
            focusRingClassName
          )}
        >
          <span
            aria-hidden="true"
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-700 dark:text-violet-400"
          >
            {uploading ? (
              <Loader2 aria-hidden="true" className="h-6 w-6 motion-safe:animate-spin" />
            ) : (
              <UploadCloud aria-hidden="true" className="h-6 w-6" />
            )}
          </span>
          <span className="text-sm font-semibold">
            {uploading
              ? "Scanning & uploading with Image Intelligence Agent..."
              : atLimit
                ? `Photo limit reached (${MAX_IMAGES_PER_REPORT} of ${MAX_IMAGES_PER_REPORT})`
                : "Drag & drop item photos here, or click to browse"}
          </span>
        </button>
        <p id={hintId} className="px-8 pb-8 text-xs text-slate-600 dark:text-slate-400">
          Up to {MAX_IMAGES_PER_REPORT} images (JPEG, PNG, WebP or GIF · max {MAX_UPLOAD_MEGABYTES}{" "}
          MB each)
        </p>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={cn("text-xs", status && STATUS_TONE_CLASS[status.tone])}
      >
        {status?.message}
      </p>

      {images.length > 0 ? (
        <ul ref={listRef} aria-label="Uploaded photos" className="grid gap-3 sm:grid-cols-2">
          {images.map((image, index) => (
            <li
              key={`${image.url}-${index}`}
              className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/40 p-3 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <ItemImage
                src={image.url}
                alt={image.aiSummary || `Uploaded photo ${index + 1} of ${images.length}`}
                width={THUMBNAIL_SIZE_PX}
                height={THUMBNAIL_SIZE_PX}
                sizes={`${THUMBNAIL_SIZE_PX}px`}
                className="h-20 w-20 shrink-0 rounded-xl bg-slate-900 object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold">{image.fileName}</p>
                  <button
                    type="button"
                    data-remove-photo
                    onClick={() => removeImage(index)}
                    aria-label={`Remove photo ${index + 1} of ${images.length}: ${image.fileName}`}
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rose-700 hover:bg-rose-500/10 dark:text-rose-400",
                      focusRingClassName
                    )}
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
                {image.aiSummary && (
                  <p className="flex items-start gap-1 text-xs text-cyan-800 dark:text-cyan-300">
                    <Sparkles aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{image.aiSummary}</span>
                  </p>
                )}
                {image.aiTags && image.aiTags.length > 0 && (
                  <ul aria-label="Detected tags" className="flex flex-wrap gap-1">
                    {image.aiTags.slice(0, MAX_VISIBLE_TAGS).map((tag) => (
                      <li
                        key={tag}
                        className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-800 dark:text-violet-300"
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <ImagePlus
            aria-hidden="true"
            className="h-3.5 w-3.5 text-violet-700 dark:text-violet-400"
          />
          No photo handy? You can still submit—the Intake &amp; Matching agents will generate visual
          cues from your description.
        </p>
      )}
    </div>
  );
}
