import type React from "react";
import { cn } from "@/lib/utils";

type CardElement = "div" | "section" | "article" | "aside" | "li";

export type GlassCardProps = React.HTMLAttributes<HTMLElement> & {
  /** Semantic element to render; defaults to a plain `div`. */
  as?: CardElement;
  /** Adds a subtle lift on hover (motion-safe only). */
  hover?: boolean;
};

/** Frosted-glass surface used for panels and cards across the app. */
export function GlassCard({
  as: Component = "div",
  hover = false,
  className,
  children,
  ...props
}: GlassCardProps): React.ReactElement {
  return (
    <Component
      className={cn(
        "glass-card rounded-2xl p-5 shadow-lg transition-all duration-200",
        hover &&
          "hover:border-violet-400/40 hover:shadow-violet-500/10 motion-safe:hover:-translate-y-0.5",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
