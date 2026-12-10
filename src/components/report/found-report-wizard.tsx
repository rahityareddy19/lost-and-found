"use client";

import React from "react";
import { useReportWizard } from "@/hooks/report-wizard";
import { DateLocationStep } from "./date-location-step";
import { FOUND_REPORT_CONFIG } from "./found-report-config";
import { FoundCustodyStep, FoundItemDetailsStep } from "./found-report-steps";
import { PhotosStep } from "./photos-step";
import { ReportWizardLayout } from "./report-wizard-layout";
import { SubmittedResult } from "./submitted-result";

/** Four-step found-item report wizard with a sealed ownership-verification secret. */
export function FoundReportWizard(): React.ReactElement {
  const wizard = useReportWizard(FOUND_REPORT_CONFIG);

  if (wizard.result) return <SubmittedResult kind="found" view={wizard.result} />;

  const { bind, form } = wizard;
  const stepContent: React.ReactNode[] = [
    <FoundItemDetailsStep key="details" bind={bind} />,
    <DateLocationStep
      key="when-where"
      kind="found"
      date={bind("dateFound")}
      time={bind("timeFound")}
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
    <FoundCustodyStep key="custody" bind={bind} />,
  ];

  return (
    <ReportWizardLayout config={FOUND_REPORT_CONFIG} wizard={wizard}>
      {stepContent[wizard.step]}
    </ReportWizardLayout>
  );
}
