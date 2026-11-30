import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Bookmark, Check, Clock, MapPin, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import type {
  DiscoveredPlace,
  DiscoveryBundle,
  DiscoveryStatus,
} from "../../types/discovery";

const MIN_BUNDLE_SIZE = 3;

interface BundleStripProps {
  status: DiscoveryStatus;
  places: DiscoveredPlace[];
  bundles: DiscoveryBundle[];
  savingId: string | null;
  onSave: (place: DiscoveredPlace) => void;
  onRetry?: () => void;
  onSelectPlace?: (place: DiscoveredPlace) => void;
  compact?: boolean;
}

function formatDistance(
  distanceM: number,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  if (distanceM < 1000) {
    return t("discovery.distanceMeters", { count: Math.round(distanceM) });
  }
  return t("discovery.distanceKm", { value: (distanceM / 1000).toFixed(1) });
}

export function BundleStrip({
  status,
  places,
  bundles,
  savingId,
  onSave,
  onRetry,
  onSelectPlace,
  compact = false,
}: BundleStripProps) {
  const { t } = useTranslation();

  if (status === "resting") {
    return (
      <div
        role="status"
        className="border-[3px] border-foreground bg-surface p-5 shadow-[4px_4px_0_var(--color-shadow)]"
      >
        <h3 className="text-base font-black uppercase tracking-tight text-text">
          {t("discovery.resting.title")}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {t("discovery.resting.description")}
        </p>
        <div className="mt-4">
          <Button asChild size="sm">
            <Link to="/places">{t("discovery.goToDiary")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (status === "unavailable") {
    return (
      <div
        role="alert"
        className="border-[3px] border-foreground bg-surface p-5 shadow-[4px_4px_0_var(--color-shadow)]"
      >
        <h3 className="text-base font-black uppercase tracking-tight text-text">
          {t("discovery.unavailable.title")}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {t("discovery.unavailable.description")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {onRetry && (
            <Button type="button" size="sm" onClick={onRetry}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {t("discovery.retry")}
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to="/places">{t("discovery.goToDiary")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (places.length === 0) {
    return (
      <div className="border-[3px] border-foreground bg-surface p-5 shadow-[4px_4px_0_var(--color-shadow)]">
        <h3 className="text-base font-black uppercase tracking-tight text-text">
          {t("discovery.empty.title")}
        </h3>
        <p className="mt-1 text-sm text-muted">{t("discovery.empty.description")}</p>
      </div>
    );
  }

  const placeById = new Map(places.map((p) => [p.external_id, p]));
  const visibleBundles = bundles
    .map((bundle) => ({
      ...bundle,
      items: bundle.place_ids
        .map((id) => placeById.get(id))
        .filter((p): p is DiscoveredPlace => Boolean(p)),
    }))
    .filter((bundle) => bundle.items.length >= MIN_BUNDLE_SIZE);

  if (visibleBundles.length === 0) {
    return null;
  }

  const bundlesToRender = compact ? visibleBundles.slice(0, 1) : visibleBundles;

  return (
    <div className={compact ? "space-y-3" : "space-y-5"}>
      {bundlesToRender.map((bundle) => {
        const title = t(`discovery.bundles.${bundle.key}`, {
          ...bundle.params,
          defaultValue: bundle.title,
        });

        return (
          <section key={bundle.key} aria-label={title} className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wide text-text">
                {title}
              </h2>
              <span className="text-xs font-bold text-muted">
                {bundle.items.length}
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2">
              {bundle.items.map((place) => {
                const isSaving = savingId === place.external_id;
                const primaryCategory = place.categories[0];

                return (
                  <article
                    key={place.external_id}
                    className="flex w-64 shrink-0 flex-col justify-between border-[3px] border-foreground bg-surface p-3.5 shadow-[4px_4px_0_var(--color-shadow)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPlace?.(place)}
                          className="text-left text-sm font-black leading-snug text-text hover:text-primary"
                        >
                          {place.name}
                        </button>
                        {place.is_open === true && (
                          <span className="inline-flex shrink-0 items-center gap-1 border-[2px] border-foreground bg-green-600 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">
                            <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                            {t("discovery.openNow")}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        {primaryCategory && (
                          <span className="border-[2px] border-foreground/40 px-1.5 py-0.5 text-[11px] font-bold text-text">
                            {primaryCategory}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5 font-semibold">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {formatDistance(place.distance_m, t)}
                        </span>
                        {place.community_rating !== null && (
                          <span className="inline-flex items-center gap-0.5 font-bold text-text">
                            <Star
                              className="h-3 w-3 fill-amber-400 text-amber-500"
                              aria-hidden="true"
                            />
                            {t("discovery.communityRating", {
                              rating: place.community_rating.toFixed(1),
                              count: place.community_rater_count,
                            })}
                          </span>
                        )}
                      </div>

                      {place.address && (
                        <p className="mt-2 line-clamp-1 text-xs text-muted">
                          {place.address}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t-[2px] border-foreground/15">
                      {place.in_diary ? (
                        place.diary_place_public_id ? (
                          <Link
                            to={`/places/${place.diary_place_public_id}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 border-[2px] border-foreground bg-background px-2.5 py-1.5 text-xs font-black uppercase text-text hover:bg-foreground hover:text-background"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {t("discovery.inYourDiary")}
                          </Link>
                        ) : (
                          <span className="inline-flex w-full items-center justify-center gap-1.5 border-[2px] border-foreground bg-background px-2.5 py-1.5 text-xs font-black uppercase text-text">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {t("discovery.inYourDiary")}
                          </span>
                        )
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSaving}
                          onClick={() => onSave(place)}
                          className="w-full"
                        >
                          {isSaving ? (
                            <>
                              <LoadingSpinner className="mr-1.5 h-3.5 w-3.5" />
                              {t("discovery.saving")}
                            </>
                          ) : (
                            <>
                              <Bookmark
                                className="mr-1.5 h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {t("discovery.save")}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
