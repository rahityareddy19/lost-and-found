import type { InputHTMLAttributes, ReactElement, ReactNode, SelectHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const FIELD_LABEL_CLASSES =
  "text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400";

export const FIELD_CONTROL_CLASSES =
  "w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] py-2.5 text-sm placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 aria-[invalid=true]:border-rose-500";

interface FieldFrameProps {
  id: string;
  label: string;
  icon?: LucideIcon;
  hint?: ReactNode;
  /** Extra content on the label row, e.g. a "Forgot password?" link. */
  labelAction?: ReactNode;
  children: ReactNode;
}

/** Joins the hint id with externally supplied description ids. */
function describedBy(id: string, hint: ReactNode, extra?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : undefined, extra].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function FieldFrame({
  id,
  label,
  icon: Icon,
  hint,
  labelAction,
  children,
}: FieldFrameProps): ReactElement {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={FIELD_LABEL_CLASSES}>
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500 dark:text-slate-400"
          />
        )}
        {children}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

interface SharedFieldProps {
  id: string;
  label: string;
  icon?: LucideIcon;
  hint?: ReactNode;
  labelAction?: ReactNode;
  /** Ids of messages (e.g. a server error) that also describe this control. */
  errorId?: string;
  invalid?: boolean;
}

type AuthFieldProps = SharedFieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "aria-describedby" | "aria-invalid">;

/**
 * Labelled text input for auth forms: `<label htmlFor>` ↔ `id`, optional
 * decorative icon, hint and error wired up through `aria-describedby`.
 */
export function AuthField({
  id,
  label,
  icon,
  hint,
  labelAction,
  errorId,
  invalid = false,
  className,
  ...inputProps
}: AuthFieldProps): ReactElement {
  return (
    <FieldFrame id={id} label={label} icon={icon} hint={hint} labelAction={labelAction}>
      <input
        id={id}
        aria-describedby={describedBy(id, hint, invalid ? errorId : undefined)}
        aria-invalid={invalid || undefined}
        className={cn(FIELD_CONTROL_CLASSES, icon ? "pl-10 pr-4" : "px-4", className)}
        {...inputProps}
      />
    </FieldFrame>
  );
}

type AuthSelectFieldProps = SharedFieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "aria-describedby" | "aria-invalid">;

/** Labelled `<select>` counterpart of {@link AuthField}. */
export function AuthSelectField({
  id,
  label,
  icon,
  hint,
  labelAction,
  errorId,
  invalid = false,
  className,
  children,
  ...selectProps
}: AuthSelectFieldProps): ReactElement {
  return (
    <FieldFrame id={id} label={label} icon={icon} hint={hint} labelAction={labelAction}>
      <select
        id={id}
        aria-describedby={describedBy(id, hint, invalid ? errorId : undefined)}
        aria-invalid={invalid || undefined}
        className={cn(
          FIELD_CONTROL_CLASSES,
          "bg-white dark:bg-[#141831]",
          icon ? "pl-10 pr-4" : "px-4",
          className
        )}
        {...selectProps}
      >
        {children}
      </select>
    </FieldFrame>
  );
}
