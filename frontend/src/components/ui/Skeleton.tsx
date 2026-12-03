import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type SkeletonProps = {
  className?: string;
  style?: CSSProperties;
};

/**
 * Static, content-shaped placeholder. The shimmer only runs when the user allows motion
 * (`motion-safe`); calm mode disables it globally via index.css.
 */
export function Skeleton({ className, style }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn("rounded-md bg-secondary motion-safe:skeleton-shimmer", className)}
      style={style}
    />
  );
}
