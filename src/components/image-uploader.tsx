"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { useApp } from "./providers";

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

export function ImageUploader({
  images,
  onChange,
  contextHints,
}: {
  images: UploadedImageMeta[];
  onChange: (next: UploadedImageMeta[]) => void;
  contextHints: { title?: string; category?: string; color?: string; brand?: string };
}) {
  const { toast } = useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    if (images.length + fileList.length > 5) {
      toast({ type: "warning", title: "Maximum 5 images per report" });
      return;
    }

    const validFiles: File[] = [];
    for (const f of Array.from(fileList)) {
      if (!["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"].includes(f.type)) {
        toast({
          type: "error",
          title: `Unsupported format: ${f.name}`,
          description: "Upload JPEG, PNG, WebP, or GIF images.",
        });
        continue;
      }
      if (f.size > 5 * 1024 * 1024) {
        toast({
          type: "error",
          title: `File too large: ${f.name}`,
          description: "Each image must be 5 MB or smaller.",
        });
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length === 0) return;
    setUploading(true);

    try {
      const fd = new FormData();
      for (const f of validFiles) fd.append("files", f);
      if (contextHints.title) fd.append("title", contextHints.title);
      if (contextHints.category) fd.append("category", contextHints.category);
      if (contextHints.color) fd.append("color", contextHints.color);
      if (contextHints.brand) fd.append("brand", contextHints.brand);

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          type: "error",
          title: "Upload failed",
          description: data.error || "Sign in first to upload images.",
        });
        return;
      }
      onChange([...images, ...data.files]);
      toast({
        type: "success",
        title: `Analyzed ${data.files.length} image(s)`,
        description: "Image Intelligence Agent extracted visual tags.",
      });
    } catch {
      toast({ type: "error", title: "Upload error" });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
          dragging
            ? "border-pink-400 bg-pink-500/10"
            : "border-slate-300 dark:border-white/20 hover:border-violet-400 hover:bg-violet-500/5"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />
        <div className="mx-auto h-12 w-12 rounded-2xl bg-violet-500/15 text-violet-400 flex items-center justify-center mb-3">
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>
        <p className="text-sm font-semibold">
          {uploading
            ? "Scanning & uploading with Image Intelligence Agent..."
            : "Drag & drop item photos here, or click to browse"}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Up to 5 images (JPEG, PNG, WebP · max 5 MB each)
        </p>
      </div>

      {images.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] p-3 flex gap-3 items-start"
            >
              <img
                src={img.url}
                alt={img.fileName}
                className="h-20 w-20 rounded-xl object-cover shrink-0 bg-slate-900"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold truncate">{img.fileName}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onChange(images.filter((_, i) => i !== idx))
                    }
                    aria-label={`Remove ${img.fileName}`}
                    className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {img.aiSummary && (
                  <p className="text-[11px] text-cyan-500 dark:text-cyan-300 flex items-start gap-1">
                    <Sparkles className="h-3 w-3 shrink-0 mt-0.5" />
                    <span>{img.aiSummary}</span>
                  </p>
                )}
                {img.aiTags && img.aiTags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {img.aiTags.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] text-violet-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {images.length === 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <ImagePlus className="h-3.5 w-3.5 text-violet-400" />
          No photo handy? You can still submit—the Intake &amp; Matching agents will
          generate visual cues from your description.
        </p>
      )}
    </div>
  );
}
