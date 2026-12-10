import type { ReactElement } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { GlassCard } from "@/components/ui";
import { SignupForm } from "@/components/auth/signup-form";

/** Campus account registration page. */
export default function SignupPage(): ReactElement {
  return (
    <AppShell showSidebar={false}>
      <div className="max-w-lg mx-auto py-6">
        <GlassCard className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold">Join Lost &amp; Found Detective</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Create your campus account to submit reports and coordinate safe returns.
            </p>
          </div>

          <SignupForm />

          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-violet-700 dark:text-violet-300 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              Sign in
            </Link>
          </p>
        </GlassCard>
      </div>
    </AppShell>
  );
}
