import type { Metadata } from "next";

const APP_NAME = "Lost & Found Detective";

/**
 * Unique, descriptive document title per page (WCAG 2.4.2 Page Titled).
 * Uses `absolute` so it reads the same whether or not the root layout
 * defines a title template.
 */
export function pageMetadata(title: string, description?: string): Metadata {
  return {
    title: { absolute: `${title} | ${APP_NAME}` },
    ...(description ? { description } : {}),
  };
}
