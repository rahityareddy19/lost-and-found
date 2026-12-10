/**
 * Design-system entry point. Import shared UI from `@/components/ui`; each
 * primitive lives in `src/components/ui/*`. Only modules that need hooks are
 * client components, so static primitives also render in Server Components.
 */
export {
  ButtonLink,
  GradientButton,
  SecondaryButton,
  buttonClassName,
  focusRingClassName,
  type ButtonLinkProps,
  type ButtonProps,
  type ButtonVariant,
} from "./ui/button";
export { GlassCard, type GlassCardProps } from "./ui/card";
export {
  StatusBadge,
  type BadgeStatus,
  type KnownStatus,
  type StatusBadgeProps,
} from "./ui/status-badge";
export { SkeletonCard, type SkeletonCardProps } from "./ui/skeleton";
export { EmptyState, type EmptyStateProps } from "./ui/empty-state";
export {
  LiveRegion,
  LoadingRegion,
  VisuallyHidden,
  type LiveRegionProps,
  type LoadingRegionProps,
} from "./ui/a11y";
export { ConfirmDialog, type ConfirmDialogProps } from "./ui/confirm-dialog";
export { StatusPanel, type StatusPanelProps } from "./ui/status-panel";
