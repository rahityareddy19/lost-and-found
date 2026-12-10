"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { AuthField } from "@/components/auth/auth-field";

interface LoginFormProps {
  /** True while this form's request is in flight. */
  submitting: boolean;
  /** True while any sign-in request (form or demo persona) is in flight. */
  busy: boolean;
  /** Id of the shared error message; linked when `invalid`. */
  errorId: string;
  /** Whether the last error came from these credentials. */
  invalid: boolean;
  onSubmit: (email: string, password: string) => void;
}

/** Email + password sign-in form with labelled, autocomplete-aware fields. */
export function LoginForm({
  submitting,
  busy,
  errorId,
  invalid,
  onSubmit,
}: LoginFormProps): ReactElement {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    onSubmit(email, password);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting || undefined}>
      <AuthField
        id="login-email"
        label="Campus Email"
        icon={Mail}
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@campus.edu"
        errorId={errorId}
        invalid={invalid}
      />

      <AuthField
        id="login-password"
        label="Password"
        icon={Lock}
        type="password"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        errorId={errorId}
        invalid={invalid}
        labelAction={
          <Link
            href="/auth/forgot-password"
            className="text-xs font-medium text-violet-700 dark:text-violet-300 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            Forgot password?
          </Link>
        }
      />

      <GradientButton
        type="submit"
        aria-disabled={busy || undefined}
        className="w-full py-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {submitting ? "Signing in..." : "Sign In"}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </GradientButton>
    </form>
  );
}
