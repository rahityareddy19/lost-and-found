import { Suspense, type ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { pageMetadata } from "@/components/auth/page-metadata";
import { LoadingRegion } from "@/components/ui";
import { VerifyView } from "@/components/verify/verify-view";

export const metadata = pageMetadata("Verify ownership");

type VerifyMatchParams = Promise<{ matchId: string }>;

/** Reads the dynamic segment inside the Suspense boundary (Cache Components). */
async function VerifyMatchContent({
  params,
}: {
  params: VerifyMatchParams;
}): Promise<ReactElement> {
  const { matchId } = await params;
  return <VerifyView key={matchId} matchId={matchId} />;
}

/** Ownership verification challenge for a single AI match. */
export default function VerifyMatchPage({ params }: { params: VerifyMatchParams }): ReactElement {
  return (
    <AppShell>
      <Suspense fallback={<LoadingRegion label="Loading verification challenge…" />}>
        <VerifyMatchContent params={params} />
      </Suspense>
    </AppShell>
  );
}
