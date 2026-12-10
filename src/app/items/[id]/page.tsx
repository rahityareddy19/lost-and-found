"use client";

import React, { Suspense, use } from "react";
import { AppShell } from "@/components/app-shell";
import { ItemDetailSkeleton } from "@/components/items/item-detail-states";
import { ItemDetailView } from "@/components/items/item-detail-view";

type ItemDetailParams = Promise<{ id: string }>;

/** Unwraps the async route params (Next 16) inside the Suspense boundary. */
function ItemDetailContent({ params }: { params: ItemDetailParams }): React.ReactElement {
  const { id } = use(params);
  return <ItemDetailView id={id} />;
}

/** Public detail page for a single lost or found report. */
export default function ItemDetailPage({
  params,
}: {
  params: ItemDetailParams;
}): React.ReactElement {
  return (
    <AppShell>
      <Suspense fallback={<ItemDetailSkeleton />}>
        <ItemDetailContent params={params} />
      </Suspense>
    </AppShell>
  );
}
