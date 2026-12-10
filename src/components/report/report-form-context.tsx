"use client";

import React, { createContext, useContext } from "react";
import type { FieldErrors } from "./report-types";

interface ReportFormContextValue {
  /** Unique per form (from `useId`) so field ids never collide. */
  idPrefix: string;
  errors: FieldErrors;
}

const ReportFormContext = createContext<ReportFormContextValue>({
  idPrefix: "report",
  errors: {},
});

/** DOM id of a field's control; shared by its label, the error summary and focus management. */
export function fieldControlId(idPrefix: string, name: string): string {
  return `${idPrefix}-${name}`;
}

/** Supplies field ids and live validation errors to every field in a report form. */
export function ReportFormProvider({
  idPrefix,
  errors,
  children,
}: ReportFormContextValue & { children: React.ReactNode }): React.ReactElement {
  return <ReportFormContext value={{ idPrefix, errors }}>{children}</ReportFormContext>;
}

/** Reads the surrounding report form's id prefix and errors. */
export function useReportFormContext(): ReportFormContextValue {
  return useContext(ReportFormContext);
}

export interface ReportFieldState {
  controlId: string;
  hintId: string;
  errorId: string;
  error: string | undefined;
}

/** Ids and current error for one named field. */
export function useReportField(name: string): ReportFieldState {
  const { idPrefix, errors } = useReportFormContext();
  const controlId = fieldControlId(idPrefix, name);
  return {
    controlId,
    hintId: `${controlId}-hint`,
    errorId: `${controlId}-error`,
    error: errors[name],
  };
}
