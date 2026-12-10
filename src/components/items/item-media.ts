/** Bundled placeholder shown when a report has no uploaded photo. */
export const FALLBACK_ITEM_IMAGE = "/demo-items/backpack.svg";

/** Returns the first photo URL of a report, or the bundled placeholder. */
export function primaryImageUrl(images: ReadonlyArray<{ url: string }> | undefined): string {
  return images?.[0]?.url || FALLBACK_ITEM_IMAGE;
}

/** Turns an agent identifier such as `MATCHING_AGENT` into `MATCHING AGENT`. */
export function formatAgentName(agentName: string | null, fallback = "SYSTEM"): string {
  return (agentName || fallback).replace(/_/g, " ");
}
