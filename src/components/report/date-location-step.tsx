"use client";

import React from "react";
import { CampusMapSelector } from "@/components/campus-map";
import type { CampusMetaStatus } from "@/hooks/report-campus-meta";
import { SelectField, TextField, type SelectOption } from "./form-field";
import type { CampusMeta, FieldBinding, ReportKind } from "./report-types";

interface DateLocationCopy {
  dateLabel: string;
  timeLabel: string;
  timePlaceholder: string;
  locationLabel: string;
  detailsLabel: string;
  detailsHint: string;
  detailsPlaceholder: string;
}

const DATE_LOCATION_COPY: Record<ReportKind, DateLocationCopy> = {
  lost: {
    dateLabel: "Date lost",
    timeLabel: "Approximate time",
    timePlaceholder: "e.g., 4:30 PM",
    locationLabel: "Campus building / zone",
    detailsLabel: "Private location detail",
    detailsHint: "Room or floor. Hidden from public listings.",
    detailsPlaceholder: "e.g., 3rd floor silent pod 3B near window outlets",
  },
  found: {
    dateLabel: "Date found",
    timeLabel: "Approximate time found",
    timePlaceholder: "e.g., 5:45 PM",
    locationLabel: "Campus location found",
    detailsLabel: "Exact spot",
    detailsHint: "Private. Used by the Verification Agent only.",
    detailsPlaceholder: "e.g., Floor 3 silent pod 3B",
  },
};

const EMPTY_LOCATION_LABEL: Record<CampusMetaStatus, string> = {
  loading: "Loading campus locations…",
  ready: "No campus locations available",
  error: "Campus locations unavailable",
};

export interface DateLocationStepProps {
  kind: ReportKind;
  date: FieldBinding<string>;
  time: FieldBinding<string>;
  location: FieldBinding<string>;
  locationDetails: FieldBinding<string>;
  meta: CampusMeta & { status: CampusMetaStatus };
}

/**
 * When and where the item was lost or found. The labelled location `<select>`
 * is the keyboard-friendly equivalent of the campus map; both edit one value.
 */
export function DateLocationStep({
  kind,
  date,
  time,
  location,
  locationDetails,
  meta,
}: DateLocationStepProps): React.ReactElement {
  const copy = DATE_LOCATION_COPY[kind];
  const locationOptions: ReadonlyArray<SelectOption<string>> = meta.locations.map((loc) => ({
    value: loc.id,
    label: `${loc.name} (${loc.zone})`,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField field={date} type="date" max={meta.today} label={copy.dateLabel} required />
        <TextField field={time} label={copy.timeLabel} placeholder={copy.timePlaceholder} />
        <SelectField
          field={location}
          label={copy.locationLabel}
          required
          hint="Or choose a marker on the campus map below."
          options={locationOptions}
          emptyOptionLabel={location.value ? undefined : EMPTY_LOCATION_LABEL[meta.status]}
          className="sm:col-span-2"
        />
      </div>

      <CampusMapSelector
        locations={meta.locations}
        selectedId={location.value}
        onSelect={location.onChange}
      />

      <TextField
        field={locationDetails}
        label={copy.detailsLabel}
        hint={copy.detailsHint}
        placeholder={copy.detailsPlaceholder}
      />
    </div>
  );
}
