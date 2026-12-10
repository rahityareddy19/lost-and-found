"use client";

import React from "react";
import {
  ImageUploader,
  type ImageContextHints,
  type UploadedImageMeta,
} from "@/components/image-uploader";
import { useReportField } from "./report-form-context";
import { IMAGES_FIELD } from "./report-types";

export interface PhotosStepProps {
  images: UploadedImageMeta[];
  onImagesChange: (next: UploadedImageMeta[]) => void;
  /** Item details; the uploader only sends title, category, color and brand. */
  item: ImageContextHints;
}

/** Optional photo step: uploads are analysed by the Image Intelligence Agent. */
export function PhotosStep({ images, onImagesChange, item }: PhotosStepProps): React.ReactElement {
  const { errorId, error } = useReportField(IMAGES_FIELD);
  return (
    <div className="space-y-3">
      <ImageUploader images={images} onChange={onImagesChange} contextHints={item} />
      {error && (
        <p id={errorId} className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
