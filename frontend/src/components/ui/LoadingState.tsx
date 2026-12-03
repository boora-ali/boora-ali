import { useTranslation } from "react-i18next";
import { Skeleton } from "./Skeleton";

export function LoadingState({ variant = "cards" }: { variant?: "cards" | "detail" }) {
  const { t } = useTranslation();

  if (variant === "detail") {
    return (
      <div role="status" aria-label={t("common.loading")} className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
        <Skeleton className="h-10 w-24 rounded-full" />
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <Skeleton className="h-56 rounded-none sm:h-72" />
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-7 w-2/3 rounded-full" />
            <Skeleton className="h-4 w-1/3 rounded-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div role="status" aria-label={t("common.loading")} className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-border bg-surface">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-2.5 p-4">
            <Skeleton className="h-4 w-3/4 rounded-full" />
            <Skeleton className="h-3 w-1/2 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
