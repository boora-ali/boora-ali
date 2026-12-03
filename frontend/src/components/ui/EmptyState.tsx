import type { ReactNode } from "react";
import { LottieState, type LottieStateName } from "./LottieState";

export function EmptyState({
  title,
  description,
  action,
  animation = "empty-places",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  animation?: LottieStateName;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <div data-decorative aria-hidden="true">
        <LottieState animation={animation} label={title} className="h-32 w-32" />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-text">{title}</h3>
        {description && <p className="mt-2 max-w-sm text-base text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
