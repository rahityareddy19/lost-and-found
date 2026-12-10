"use client";

import React from "react";
import { useIntakePreview } from "@/hooks/report-intake-preview";
import { useReportWizard } from "@/hooks/report-wizard";
import { DateLocationStep } from "./date-location-step";
import { LOST_REPORT_CONFIG, toIntakePreviewInput } from "./lost-report-config";
import { LostContactStep, LostItemDetailsStep } from "./lost-report-steps";
import { PhotosStep } from "./photos-step";
import { ReportWizardLayout } from "./report-wizard-layout";
import { SubmittedResult } from "./submitted-result";

const ITEM_DETAILS_STEP = 0;

/** Four-step lost-item report wizard with a live Intake Agent preview. */
export function LostReportWizard(): React.ReactElement {
  const intake = useIntakePreview();
  const wizard = useReportWizard(LOST_REPORT_CONFIG, {
    onStepComplete: (step, form) => {
      if (step === ITEM_DETAILS_STEP) intake.requestPreview(toIntakePreviewInput(form));
    },
  });

  if (wizard.result) return <SubmittedResult kind="lost" view={wizard.result} />;

  const { bind, form } = wizard;
  const stepContent: React.ReactNode[] = [
    <LostItemDetailsStep
      key="details"
      bind={bind}
      onTextBlur={() => intake.requestPreview(toIntakePreviewInput(form))}
      intake={intake}
    />,
    <DateLocationStep
      key="when-where"
      kind="lost"
      date={bind("dateLost")}
      time={bind("timeLost")}
      location={bind("campusLocationId")}
      locationDetails={bind("locationDetails")}
      meta={wizard.meta}
    />,
    <PhotosStep
      key="photos"
      images={wizard.images}
      onImagesChange={wizard.setImages}
      item={form}
    />,
    <LostContactStep key="contact" bind={bind} />,
  ];

  return (
    <ReportWizardLayout config={LOST_REPORT_CONFIG} wizard={wizard}>
      {stepContent[wizard.step]}
    </ReportWizardLayout>
  );
}
