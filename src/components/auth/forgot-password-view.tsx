"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound, Lock, Mail } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { AuthField } from "@/components/auth/auth-field";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { PASSWORD_HINT, getPasswordError } from "@/components/auth/password-policy";
import { apiFetch, getErrorMessage } from "@/lib/api-client";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";

type Step = "request" | "reset" | "done";

interface ResetRequestResponse {
  message?: string;
  /** Only present for demo personas in Demo Mode (email delivery simulated). */
  demoResetToken?: string | null;
}

const ERROR_ID = "reset-error";
const GENERIC_REQUEST_MESSAGE =
  "If that campus email has an account, a reset link is on its way. Check your inbox.";
const RESET_SUCCESS_MESSAGE = "Password updated! You can now sign in.";
const STEP_HEADINGS: Record<Step, string> = {
  request: "Request a reset link",
  reset: "Choose a new password",
  done: "Password updated",
};

/**
 * Two-step password reset: request a link by email, then set a new password
 * with the emailed code (`?token=` link) or the simulated demo token.
 */
export function ForgotPasswordView(): ReactElement {
  const linkToken = useSearchParams().get("token") ?? "";
  const [step, setStep] = useState<Step>(linkToken ? "reset" : "request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(linkToken);
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [passwordInvalid, setPasswordInvalid] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeadingOnRender = useRef(false);

  // Move focus to the new step's heading so keyboard and screen-reader users
  // are not stranded when the previous form unmounts.
  useEffect(() => {
    if (!focusHeadingOnRender.current) return;
    focusHeadingOnRender.current = false;
    headingRef.current?.focus();
  }, [step]);

  function goTo(next: Step): void {
    focusHeadingOnRender.current = true;
    setStep(next);
  }

  async function handleRequest(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const data = await apiFetch<ResetRequestResponse>("/api/auth/forgot-password", {
        method: "POST",
        json: { email },
      });
      setMessage(data.message || GENERIC_REQUEST_MESSAGE);
      if (data.demoResetToken) {
        setDemoToken(data.demoResetToken);
        setToken(data.demoResetToken);
        goTo("reset");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not request a password reset."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setPasswordInvalid(false);
    const policyError = getPasswordError(newPassword);
    if (policyError) {
      setError(policyError);
      setPasswordInvalid(true);
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ message?: string }>("/api/auth/forgot-password", {
        method: "POST",
        json: { token: token.trim(), newPassword },
      });
      setMessage(data.message || RESET_SUCCESS_MESSAGE);
      goTo("done");
    } catch (err) {
      setError(getErrorMessage(err, "Could not reset password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href="/auth/login"
        className="inline-flex min-h-6 items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Sign In
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Reset Password</h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Enter your campus email to receive a reset link.
          {DEMO_MODE_ENABLED &&
            " In Demo Mode, demo accounts preview the reset token so you can test the complete flow."}
        </p>
      </div>

      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none"
      >
        {STEP_HEADINGS[step]}
      </h2>

      <FormFeedback id={ERROR_ID} message={error} />
      <FormFeedback tone={step === "done" ? "success" : "info"} message={message} />

      {step === "request" && (
        <form onSubmit={handleRequest} className="space-y-4" aria-busy={submitting || undefined}>
          <AuthField
            id="reset-email"
            label="Campus Email"
            icon={Mail}
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="maya.lin@campus.edu"
            errorId={ERROR_ID}
            invalid={Boolean(error)}
          />
          <GradientButton
            type="submit"
            aria-disabled={submitting || undefined}
            className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {submitting ? "Sending..." : "Send Reset Link"}
          </GradientButton>
          <button
            type="button"
            onClick={() => goTo("reset")}
            className="w-full min-h-6 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            Have a reset code?
          </button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={handleReset} className="space-y-4" aria-busy={submitting || undefined}>
          {demoToken && (
            <p className="rounded-xl bg-violet-500/10 border border-violet-500/30 p-3 text-xs">
              <span className="font-semibold text-violet-800 dark:text-violet-300">
                Simulated Email Token:
              </span>{" "}
              <code className="break-all text-cyan-800 dark:text-cyan-300">{demoToken}</code>
            </p>
          )}
          <AuthField
            id="reset-token"
            label="Reset Code"
            icon={KeyRound}
            type="text"
            name="token"
            autoComplete="one-time-code"
            inputMode="text"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            hint="From the password reset email."
            errorId={ERROR_ID}
            invalid={Boolean(error) && !passwordInvalid}
          />
          <AuthField
            id="reset-new-password"
            label="New Password"
            icon={Lock}
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={PASSWORD_MAX_LENGTH}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint={PASSWORD_HINT}
            errorId={ERROR_ID}
            invalid={passwordInvalid}
          />
          <GradientButton
            type="submit"
            aria-disabled={submitting || undefined}
            className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {submitting ? "Updating..." : "Update Password"}
          </GradientButton>
        </form>
      )}

      {step === "done" && (
        <ButtonLink href="/auth/login" className="w-full">
          Continue to Sign In
        </ButtonLink>
      )}
    </div>
  );
}
