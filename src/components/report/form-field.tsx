"use client";

import React from "react";
import { AlertCircle } from "lucide-react";
import { focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useReportField } from "./report-form-context";
import type { FieldBinding } from "./report-types";

const LABEL_CLASS =
  "block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400";
const HINT_CLASS = "text-xs text-slate-600 dark:text-slate-400";
const CONTROL_CLASS = cn(
  "w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm dark:border-white/15",
  "aria-[invalid=true]:border-rose-600 dark:aria-[invalid=true]:border-rose-400",
  focusRingClassName
);
const TEXT_CONTROL_CLASS = cn(CONTROL_CLASS, "bg-white/70 dark:bg-white/[0.04]");
const SELECT_CONTROL_CLASS = cn(CONTROL_CLASS, "bg-white dark:bg-[#141831]");

/** Visible asterisk for sighted users plus an explicit "(required)" for screen readers. */
function RequiredMark(): React.ReactElement {
  return (
    <>
      <span aria-hidden="true" className="ml-0.5 text-rose-700 dark:text-rose-400">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

function FieldError({ id, message }: { id: string; message: string }): React.ReactElement {
  return (
    <p
      id={id}
      className="flex items-start gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/** ARIA wiring handed to the control rendered inside a `FormField`. */
export interface FieldControlProps {
  id: string;
  required?: boolean;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

export interface FormFieldProps {
  /** Request-body field name; determines the control id and error lookup. */
  name: string;
  label: React.ReactNode;
  required?: boolean;
  /** Helper text linked to the control with `aria-describedby`. */
  hint?: React.ReactNode;
  className?: string;
  labelClassName?: string;
  hintClassName?: string;
  children: (control: FieldControlProps) => React.ReactNode;
}

/**
 * Label, helper text, control and inline error for one form field. The label
 * is bound with `htmlFor`, and the hint and error are linked to the control
 * via `aria-describedby`; invalid controls get `aria-invalid`.
 */
export function FormField({
  name,
  label,
  required = false,
  hint,
  className,
  labelClassName,
  hintClassName,
  children,
}: FormFieldProps): React.ReactElement {
  const { controlId, hintId, errorId, error } = useReportField(name);
  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ");

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={controlId} className={cn(LABEL_CLASS, labelClassName)}>
        {label}
        {required && <RequiredMark />}
      </label>
      {hint && (
        <p id={hintId} className={cn(HINT_CLASS, hintClassName)}>
          {hint}
        </p>
      )}
      {children({
        id: controlId,
        required: required || undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

type FieldChromeProps = Omit<FormFieldProps, "name" | "children">;

interface TextControlProps extends FieldChromeProps {
  field: FieldBinding<string>;
  placeholder?: string;
  /** Item descriptions are not personal data, so browser autofill is off by default. */
  autoComplete?: string;
  controlClassName?: string;
  onBlur?: () => void;
}

export interface TextFieldProps extends TextControlProps {
  type?: "text" | "date";
  /** Latest selectable value for date inputs (YYYY-MM-DD). */
  max?: string;
}

/** Labelled single-line text or date input bound to a wizard field. */
export function TextField({
  field,
  type = "text",
  max,
  placeholder,
  autoComplete = "off",
  controlClassName,
  onBlur,
  ...chrome
}: TextFieldProps): React.ReactElement {
  return (
    <FormField name={field.name} {...chrome}>
      {(control) => (
        <input
          {...control}
          name={field.name}
          type={type}
          max={max || undefined}
          value={field.value}
          onChange={(event) => field.onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={cn(TEXT_CONTROL_CLASS, controlClassName)}
        />
      )}
    </FormField>
  );
}

export interface TextAreaFieldProps extends TextControlProps {
  rows: number;
}

/** Labelled multi-line text input bound to a wizard field. */
export function TextAreaField({
  field,
  rows,
  placeholder,
  autoComplete = "off",
  controlClassName,
  onBlur,
  ...chrome
}: TextAreaFieldProps): React.ReactElement {
  return (
    <FormField name={field.name} {...chrome}>
      {(control) => (
        <textarea
          {...control}
          name={field.name}
          rows={rows}
          value={field.value}
          onChange={(event) => field.onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={cn(TEXT_CONTROL_CLASS, controlClassName)}
        />
      )}
    </FormField>
  );
}

export interface SelectOption<TValue extends string> {
  value: TValue;
  label: string;
}

export interface SelectFieldProps<TValue extends string> extends FieldChromeProps {
  field: FieldBinding<TValue>;
  options: ReadonlyArray<SelectOption<TValue>>;
  /** Disabled first option shown while the value is empty (e.g. while loading). */
  emptyOptionLabel?: string;
}

/** Labelled `<select>` whose change handler only ever emits one of `options`. */
export function SelectField<TValue extends string>({
  field,
  options,
  emptyOptionLabel,
  ...chrome
}: SelectFieldProps<TValue>): React.ReactElement {
  function handleChange(event: React.ChangeEvent<HTMLSelectElement>): void {
    const option = options.find((candidate) => candidate.value === event.target.value);
    if (option) field.onChange(option.value);
  }

  return (
    <FormField name={field.name} {...chrome}>
      {(control) => (
        <select
          {...control}
          name={field.name}
          value={field.value}
          onChange={handleChange}
          className={SELECT_CONTROL_CLASS}
        >
          {emptyOptionLabel !== undefined && (
            <option value="" disabled>
              {emptyOptionLabel}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  );
}

export interface CheckboxFieldProps {
  field: FieldBinding<boolean>;
  label: React.ReactNode;
  /** Explanation linked to the checkbox with `aria-describedby`. */
  description?: React.ReactNode;
  className?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  /** Tailwind `accent-*` class for the native checkbox. */
  accentClassName?: string;
}

/** Card-style checkbox: the whole label row is the click target (>= 24px). */
export function CheckboxField({
  field,
  label,
  description,
  className,
  labelClassName,
  descriptionClassName,
  accentClassName = "accent-violet-600",
}: CheckboxFieldProps): React.ReactElement {
  const { controlId, hintId } = useReportField(field.name);

  return (
    <div className={cn("space-y-1 rounded-2xl border p-4", className)}>
      <label
        htmlFor={controlId}
        className={cn(
          "flex cursor-pointer items-start gap-3 text-xs font-semibold",
          labelClassName
        )}
      >
        <input
          id={controlId}
          name={field.name}
          type="checkbox"
          checked={field.value}
          onChange={(event) => field.onChange(event.target.checked)}
          aria-describedby={description ? hintId : undefined}
          className={cn(
            "mt-0.5 h-5 w-5 shrink-0 cursor-pointer",
            accentClassName,
            focusRingClassName
          )}
        />
        <span className="flex items-center gap-1.5">{label}</span>
      </label>
      {description && (
        <p id={hintId} className={cn("pl-8 text-xs", descriptionClassName)}>
          {description}
        </p>
      )}
    </div>
  );
}
