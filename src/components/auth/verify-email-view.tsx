"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, MailCheck } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { AuthField } from "@/components/auth/auth-field";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { DEMO_MODE_ENABLED } from "@/lib/demo-mode";
import { apiFetch, getErrorMessage } from "@/lib/api-client";

const ERROR_ID = "verify-email-error";
const TOKEN_HINT = DEMO_MODE_ENABLED
  ? "Paste the code from your verification email. In Demo Mode you can leave it blank while signed in."
  : "Paste the code from your verification email.";

/** Confirms a campus email address with the emailed (or simulated) token. */
export function VerifyEmailView(): ReactElement {
  const linkToken = useSearchParams().get("token") ?? "";
  const { refreshAuth, toast } = useApp();
  const [token, setToken] = useState(linkToken);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (verified) headingRef.current?.focus();
  }, [verified]);

  async function handleVerify(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await apiFetch<{ verified: boolean }>("/api/auth/verify-email", {
        method: "POST",
        json: { token: token.trim() || undefined },
      });
      setVerified(true);
      await refreshAuth();
      toast({ type: "success", title: "Campus email verified!" });
    } catch (err) {
      setError(getErrorMessage(err, "Verification failed."));
    } finally {
      setLoading(false);
    }
  }

  const StatusIcon = verified ? CheckCircle2 : MailCheck;

  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
        <StatusIcon
          aria-hidden="true"
          className={verified ? "h-7 w-7 text-emerald-600 dark:text-emerald-400" : "h-7 w-7"}
        />
      </div>

      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
        {verified ? "Email Verified!" : "Verify Your Campus Email"}
      </h1>
      <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
        {verified
          ? "Your campus identity is confirmed. You can now submit reports and verify ownership."
          : "Confirm your email with the verification code we sent you."}
      </p>

      <FormFeedback id={ERROR_ID} message={error} className="text-left" />

      {verified ? (
        <ButtonLink href="/dashboard" className="w-full">
          Go to Dashboard
        </ButtonLink>
      ) : (
        <form
          onSubmit={handleVerify}
          className="space-y-3 text-left"
          aria-busy={loading || undefined}
        >
          <AuthField
            id="verify-email-token"
            label="Verification Code"
            icon={KeyRound}
            type="text"
            name="token"
            autoComplete="one-time-code"
            inputMode="text"
            autoCapitalize="none"
            spellCheck={false}
            required={!DEMO_MODE_ENABLED}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            hint={TOKEN_HINT}
            errorId={ERROR_ID}
            invalid={Boolean(error)}
          />
          <GradientButton
            type="submit"
            aria-disabled={loading || undefined}
            className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Confirm Verification"}
          </GradientButton>
        </form>
      )}

      {!verified && (
        <ButtonLink href="/dashboard" variant="secondary" className="text-xs">
          Skip to Dashboard
        </ButtonLink>
      )}
    </div>
  );
}
