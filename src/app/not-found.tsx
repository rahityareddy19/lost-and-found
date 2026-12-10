import type React from "react";
import type { Metadata } from "next";
import { Compass, Home, SearchX } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ButtonLink, StatusPanel } from "@/components/ui";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you were looking for does not exist or has moved.",
};

/** 404 page for unmatched URLs and `notFound()` calls, inside the app shell. */
export default function NotFound(): React.ReactElement {
  return (
    <AppShell showSidebar={false}>
      <div className="flex min-h-[60vh] items-center justify-center">
        <StatusPanel
          icon={<SearchX className="h-6 w-6" />}
          title="Page not found"
          description="We couldn't find that page. It may have moved, or the link may be out of date."
          actions={
            <>
              <ButtonLink href="/">
                <Home aria-hidden="true" className="h-4 w-4" />
                Return home
              </ButtonLink>
              <ButtonLink href="/browse" variant="secondary">
                <Compass aria-hidden="true" className="h-4 w-4" />
                Browse items
              </ButtonLink>
            </>
          }
        />
      </div>
    </AppShell>
  );
}
