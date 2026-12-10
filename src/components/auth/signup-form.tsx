"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Lock, Mail, MailCheck, Phone, User } from "lucide-react";
import { GradientButton } from "@/components/ui";
import { useApp } from "@/components/providers";
import { AuthField, AuthSelectField } from "@/components/auth/auth-field";
import { ButtonLink } from "@/components/auth/button-link";
import { FormFeedback } from "@/components/auth/form-feedback";
import { PASSWORD_HINT, getPasswordError } from "@/components/auth/password-policy";
import { ApiClientError, apiFetch, getErrorMessage } from "@/lib/api-client";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";

interface Institution {
  id: string;
  name: string;
}

interface SignupResponse {
  message?: string;
  /** Only returned in Demo Mode, where email delivery is simulated. */
  verificationToken?: string | null;
}

type SignupField = "name" | "email" | "institution" | "phone" | "password";

const ERROR_ID = "signup-error";
const HTTP_CONFLICT = 409;
const CHECK_EMAIL_MESSAGE =
  "Account created! Check your campus inbox and open the verification link to confirm your email.";

const INITIAL_FORM = {
  name: "",
  email: "",
  password: "",
  institutionId: "",
  phone: "",
};

/** Best-effort mapping of a server error to the field it concerns. */
function fieldForError(err: unknown): SignupField | null {
  if (err instanceof ApiClientError && err.status === HTTP_CONFLICT) return "email";
  const message = getErrorMessage(err, "").toLowerCase();
  if (message.includes("password")) return "password";
  if (message.includes("email")) return "email";
  if (message.includes("phone")) return "phone";
  if (message.includes("institution") || message.includes("campus")) return "institution";
  if (message.includes("name")) return "name";
  return null;
}

/** Campus account registration form (name, email, campus, phone, password). */
export function SignupForm(): ReactElement {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState<SignupField | null>(null);
  const [loading, setLoading] = useState(false);
  /** Set when the account exists but the email must be verified from the inbox. */
  const [checkEmailMessage, setCheckEmailMessage] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const doneHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (checkEmailMessage) doneHeadingRef.current?.focus();
  }, [checkEmailMessage]);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ institutions?: Institution[] }>("/api/meta", { signal: controller.signal })
      .then((data) => {
        const list = data.institutions ?? [];
        setInstitutions(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, institutionId: prev.institutionId || list[0].id }));
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(err, "Could not load campus list. Refresh to try again."));
      });
    return () => controller.abort();
  }, []);

  function update(field: keyof typeof INITIAL_FORM, value: string): void {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function fail(message: string, field: SignupField | null): void {
    setError(message);
    setInvalidField(field);
    if (field) {
      formRef.current?.querySelector<HTMLElement>(`#signup-${field}`)?.focus();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (loading) return;
    setError("");
    setInvalidField(null);

    const passwordError = getPasswordError(form.password);
    if (passwordError) {
      fail(passwordError, "password");
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch<SignupResponse>("/api/auth/signup", {
        method: "POST",
        json: form,
      });
      await refreshAuth();
      const token = data.verificationToken;
      if (!token) {
        // Real email delivery: never route a token through the URL ourselves.
        setCheckEmailMessage(data.message || CHECK_EMAIL_MESSAGE);
        setLoading(false);
        return;
      }
      toast({
        type: "success",
        title: "Account created!",
        description: "Confirm your campus email on the next screen.",
      });
      router.push(`/auth/verify-email?token=${encodeURIComponent(token)}`);
    } catch (err) {
      fail(getErrorMessage(err, "Could not create account."), fieldForError(err));
      setLoading(false);
    }
  }

  const fieldState = (field: SignupField): { errorId: string; invalid: boolean } => ({
    errorId: ERROR_ID,
    invalid: invalidField === field,
  });

  if (checkEmailMessage) {
    return (
      <div className="space-y-4 text-center">
        <MailCheck
          className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        <h2 ref={doneHeadingRef} tabIndex={-1} className="text-lg font-bold focus:outline-none">
          Check your email
        </h2>
        <FormFeedback tone="success" message={checkEmailMessage} className="text-left" />
        <ButtonLink href="/dashboard" className="w-full">
          Continue to Dashboard
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FormFeedback id={ERROR_ID} message={error} />
      <p role="status" className="sr-only">
        {loading ? "Creating your account…" : ""}
      </p>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-4"
        aria-busy={loading || undefined}
      >
        <AuthField
          id="signup-name"
          label="Full Name"
          icon={User}
          type="text"
          name="name"
          autoComplete="name"
          required
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          placeholder="Alex Rivera"
          {...fieldState("name")}
        />

        <AuthField
          id="signup-email"
          label="Campus Email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
          placeholder="alex@northbridge.edu"
          {...fieldState("email")}
        />

        <AuthSelectField
          id="signup-institution"
          label="Campus / Institution"
          icon={Building2}
          name="institution"
          autoComplete="organization"
          required
          value={form.institutionId}
          onChange={(e) => update("institutionId", e.target.value)}
          {...fieldState("institution")}
        >
          {institutions.length === 0 && <option value="">Loading campuses…</option>}
          {institutions.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.name}
            </option>
          ))}
        </AuthSelectField>

        <AuthField
          id="signup-phone"
          label="Phone Number (Optional)"
          icon={Phone}
          type="tel"
          name="phone"
          autoComplete="tel"
          inputMode="tel"
          value={form.phone}
          onChange={(e) => update("phone", e.target.value)}
          placeholder="+1 (617) 555-0100"
          hint="Never shown publicly."
          {...fieldState("phone")}
        />

        <AuthField
          id="signup-password"
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
          hint={PASSWORD_HINT}
          {...fieldState("password")}
        />

        <GradientButton
          type="submit"
          aria-disabled={loading || undefined}
          className="w-full py-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {loading ? "Creating Account..." : "Create Account"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </GradientButton>
      </form>
    </div>
  );
}
