"use client";

import React from "react";
import { Bot } from "lucide-react";
import { GlassCard } from "@/components/ui";
import type { ReportDetailResponse } from "@/types/api";
import { AgentLogList } from "./agent-log-list";
import { ErrorNotice } from "./error-notice";
import { ItemActionsCard } from "./item-actions-card";
import { BackToBrowseLink, ItemDetailSkeleton, ItemNotFound } from "./item-detail-states";
import { ItemGallery } from "./item-gallery";
import { ItemMatchCandidates } from "./item-match-candidates";
import { ItemOverview } from "./item-overview";
import { RelatedReports } from "./related-reports";
import { useApiResource } from "./use-api-resource";

const NOT_FOUND = 404;

/** Loads one report by id (or report code) and renders its detail page. */
export function ItemDetailView({ id }: { id: string }): React.ReactElement {
  const { data, loading, error, errorStatus, reload } = useApiResource<ReportDetailResponse>(
    `/api/reports/${encodeURIComponent(id)}`
  );

  let content: React.ReactNode;
  if (loading) {
    content = <ItemDetailSkeleton />;
  } else if (errorStatus === NOT_FOUND) {
    content = <ItemNotFound />;
  } else if (error || !data) {
    content = (
      <>
        <h1 className="sr-only">Item details</h1>
        <ErrorNotice
          title="This report could not be loaded"
          message={error ?? "Please try again."}
          onRetry={reload}
        />
      </>
    );
  } else {
    const { item, matches, related, timeline } = data;
    content = (
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <ItemGallery key={item.id} item={item} />
          <ItemOverview item={item} />
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Bot aria-hidden="true" className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              Report &amp; Agent Activity Timeline
            </h2>
            <AgentLogList
              entries={timeline}
              emptyText="Intake Agent logged this submission. Matching scans run automatically."
            />
          </GlassCard>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <ItemActionsCard key={item.id} item={item} />
          <ItemMatchCandidates matches={matches} />
          <RelatedReports reports={related} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackToBrowseLink />
      {content}
    </div>
  );
}
