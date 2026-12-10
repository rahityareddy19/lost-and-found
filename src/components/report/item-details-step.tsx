"use client";

import React from "react";
import { ITEM_CATEGORIES, type ItemCategory } from "@/lib/constants";
import { SelectField, TextAreaField, TextField, type SelectOption } from "./form-field";
import type { FieldBinding, ReportKind } from "./report-types";

interface ItemDetailsCopy {
  titleLabel: string;
  titlePlaceholder: string;
  colorPlaceholder: string;
  brandPlaceholder: string;
  descriptionLabel: string;
  descriptionHint: string;
  descriptionPlaceholder: string;
  descriptionRows: number;
}

const ITEM_DETAILS_COPY: Record<ReportKind, ItemDetailsCopy> = {
  lost: {
    titleLabel: "Item title",
    titlePlaceholder: 'e.g., Space Gray MacBook Pro 14" or Blue Hydro Flask',
    colorPlaceholder: "e.g., Space Gray, Black, Teal",
    brandPlaceholder: "e.g., Apple, Sony, Fossil",
    descriptionLabel: "Detailed description",
    descriptionHint: "At least 10 characters: appearance, case, contents and circumstances.",
    descriptionPlaceholder: "Describe appearance, case, contents, and circumstances...",
    descriptionRows: 3,
  },
  found: {
    titleLabel: "Found item title",
    titlePlaceholder: "e.g., Apple MacBook Pro 14-inch or Brown Leather Wallet",
    colorPlaceholder: "e.g., Black, Brown, Silver",
    brandPlaceholder: "e.g., Apple, Fossil, Hydro Flask",
    descriptionLabel: "Public description",
    descriptionHint:
      "At least 10 characters. Leave hidden ownership details out of this public text.",
    descriptionPlaceholder: "General description without revealing hidden ownership details...",
    descriptionRows: 2,
  },
};

const CATEGORY_OPTIONS: ReadonlyArray<SelectOption<ItemCategory>> = ITEM_CATEGORIES.map(
  (category) => ({ value: category, label: category })
);

/** Fields both report kinds collect on their first step. */
export interface ItemDetailsFields {
  title: FieldBinding<string>;
  category: FieldBinding<ItemCategory>;
  color: FieldBinding<string>;
  brand: FieldBinding<string>;
  description: FieldBinding<string>;
}

export interface ItemDetailsStepProps {
  kind: ReportKind;
  fields: ItemDetailsFields;
  /** Fires when the title or description loses focus (e.g. live intake preview). */
  onTextBlur?: () => void;
  /** Kind-specific fields placed after Brand in the grid. */
  afterBrand?: React.ReactNode;
  /** Kind-specific fields placed after the description in the grid. */
  afterDescription?: React.ReactNode;
  /** Content rendered below the field grid. */
  children?: React.ReactNode;
}

/** First wizard step: what the item is. Copy adapts to the report kind. */
export function ItemDetailsStep({
  kind,
  fields,
  onTextBlur,
  afterBrand,
  afterDescription,
  children,
}: ItemDetailsStepProps): React.ReactElement {
  const copy = ITEM_DETAILS_COPY[kind];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          field={fields.title}
          label={copy.titleLabel}
          required
          hint="At least 3 characters."
          placeholder={copy.titlePlaceholder}
          onBlur={onTextBlur}
          className="sm:col-span-2"
        />
        <SelectField field={fields.category} label="Category" required options={CATEGORY_OPTIONS} />
        <TextField field={fields.color} label="Color" placeholder={copy.colorPlaceholder} />
        <TextField field={fields.brand} label="Brand" placeholder={copy.brandPlaceholder} />
        {afterBrand}
        <TextAreaField
          field={fields.description}
          label={copy.descriptionLabel}
          required
          hint={copy.descriptionHint}
          rows={copy.descriptionRows}
          placeholder={copy.descriptionPlaceholder}
          onBlur={onTextBlur}
          className="sm:col-span-2"
        />
        {afterDescription}
      </div>
      {children}
    </div>
  );
}
