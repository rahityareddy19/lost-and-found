import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { ButtonLink } from "@/components/auth/button-link";

interface SignInRequiredProps {
  /** Page name announced as the (visually hidden) level-one heading. */
  pageTitle: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

/**
 * Signed-out placeholder shared by account-only pages. Keeps a page-level
 * `<h1>` for screen-reader navigation and links to the sign-in page.
 */
export function SignInRequired({
  pageTitle,
  icon: Icon,
  title,
  description,
}: SignInRequiredProps): ReactElement {
  return (
    <section aria-labelledby="sign-in-required-title">
      <h1 id="sign-in-required-title" className="sr-only">
        {pageTitle}
      </h1>
      <EmptyState
        icon={<Icon className="h-7 w-7" aria-hidden="true" />}
        title={title}
        description={description}
        action={<ButtonLink href="/auth/login">Sign In / Demo Login</ButtonLink>}
      />
    </section>
  );
}
