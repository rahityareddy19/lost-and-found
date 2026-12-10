import { Suspense, type ReactElement } from "react";
import { redirect } from "next/navigation";
import { caseAnchorId } from "@/components/recovery/types";

/** Case ids are cuids; anything else falls back to the plain list. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

type RecoveryCaseParams = Promise<{ id: string }>;

/** Resolves the dynamic segment inside Suspense and redirects to the case anchor. */
async function RedirectToCase({ params }: { params: RecoveryCaseParams }): Promise<never> {
  const { id } = await params;
  redirect(SAFE_ID.test(id) ? `/recovery#${caseAnchorId(id)}` : "/recovery");
}

/**
 * Notification deep links use `/recovery/<caseId>`. Cases are coordinated on
 * the list page, so redirect there and let it focus the matching case.
 */
export default function RecoveryCaseRedirect({
  params,
}: {
  params: RecoveryCaseParams;
}): ReactElement {
  return (
    <Suspense fallback={null}>
      <RedirectToCase params={params} />
    </Suspense>
  );
}
