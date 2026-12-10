import type { ReactElement, ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type FeedbackTone = "error" | "success" | "info";

const TONE_CLASSES: Record<FeedbackTone, string> = {
  error: "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  info: "border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200",
};

const TONE_ICONS = {
  error: AlertTriangle,
  success: CheckCircle2,
  info: Info,
} as const;

interface FormFeedbackProps {
  /** Referenced by `aria-describedby` on the controls the message is about. */
  id?: string;
  tone?: FeedbackTone;
  /** Message to show; nothing visible is rendered while empty. */
  message?: ReactNode;
  className?: string;
}

/**
 * Persistent live region for form results. The container is always mounted so
 * screen readers reliably announce messages inserted later: errors use
 * `role="alert"` (assertive), success/info use `role="status"` (polite).
 */
export function FormFeedback({
  id,
  tone = "error",
  message,
  className,
}: FormFeedbackProps): ReactElement {
  const Icon = TONE_ICONS[tone];
  return (
    <div id={id} role={tone === "error" ? "alert" : "status"}>
      {message ? (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
            TONE_CLASSES[tone],
            className
          )}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      ) : null}
    </div>
  );
}
