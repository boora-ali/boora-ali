import { startTransition, useEffect, useRef, useState, type ComponentType } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { placesService, placePageCache, type Page, type PlaceFilters } from "../services/places.service";
import type { Place, PlacePin, PlaceStatus } from "../types/place";
import { PLACE_STATUSES } from "../utils/constants";
import { PLACES_CHANGED_EVENT } from "../utils/places-state";
import { useDebounce } from "../hooks/useDebounce";
import { PlaceCard } from "../components/places/PlaceCard";
import { Button } from "@/components/ui/button";
import { Eye, Check, Star, X, List, Map as MapIcon, Plus, LayoutGrid, Compass } from "lucide-react";
import { PlaceFilterPopover } from "../components/places/PlaceFilterPopover";
import { PlacesMap } from "../components/places/PlacesMap";
import { isSessionExpiredError } from "../services/api-errors";
import { PaginationDots } from "../components/ui/PaginationDots";
import { PageState } from "../components/ui/PageState";
import { PageHeader } from "../components/ui/PageHeader";
import { chipClass } from "../components/ui/chip-styles";
import { Skeleton } from "../components/ui/Skeleton";
import { useReducedMotion } from "../hooks/useReducedMotion";
import {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";

const PAGE_SIZE = 4;

const STATUS_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  all: LayoutGrid,
  want_to_visit: Eye,
  visited: Check,
  favorite: Star,
  would_not_return: X,
};

export default function PlacesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [data, setData] = useState<Page<Place> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [status, setStatus] = useState<PlaceStatus | "">("");
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState<number | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState("");
  const [mapPlaces, setMapPlaces] = useState<PlacePin[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const skipNextSelect = useRef(false);
  const [advFilters, setAdvFilters] = useState<PlaceFilters>({});
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const handlePlacesChanged = () => setRefreshTick((value) => value + 1);
    window.addEventListener(PLACES_CHANGED_EVENT, handlePlacesChanged);
    return () => window.removeEventListener(PLACES_CHANGED_EVENT, handlePlacesChanged);
  }, []);

  // No mobile, ao voltar ao app depois de ficar em background, as presigned URLs
  // do R2 podem ter expirado. visibilitychange invalida o cache e força novo fetch.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setRefreshTick((t) => t + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Reset cache and page when filters/search change (React docs pattern: storing prev render info)
  const advFiltersKey = JSON.stringify(advFilters);
  const queryKey = `${debouncedSearch}\u0000${status}\u0000${advFiltersKey}\u0000${refreshTick}`;
  const [prevFilters, setPrevFilters] = useState({ debouncedSearch, status, refreshTick, advFiltersKey });
  if (
    prevFilters.debouncedSearch !== debouncedSearch ||
    prevFilters.status !== status ||
    prevFilters.refreshTick !== refreshTick ||
    prevFilters.advFiltersKey !== advFiltersKey
  ) {
    setPrevFilters({ debouncedSearch, status, refreshTick, advFiltersKey });
    placePageCache.invalidate();
    setPage(1);
  }

  useEffect(() => {
    const cached = placePageCache.get(page, debouncedSearch, status, advFilters);
    if (cached) {
      startTransition(() => {
        setData(cached);
        setLoadedPage(page);
        setLoadedQueryKey(queryKey);
        setLoading(false);
      });
      return;
    }

    let cancelled = false;
    startTransition(() => {
      setLoading(true);
    });
    placesService
      .list({ page, search: debouncedSearch || undefined, status: (status as PlaceStatus) || undefined, ...advFilters })
      .then((nextData) => {
        if (cancelled) return;
        placePageCache.set(page, nextData, debouncedSearch, status, advFilters);
        setData(nextData);
        setLoadedPage(page);
        setLoadedQueryKey(queryKey);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        if (isSessionExpiredError(err)) {
          navigate("/login", { replace: true });
          return;
        }
        setError(t("places.error"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate, debouncedSearch, status, page, t, refreshTick, advFilters, queryKey]);

  useEffect(() => {
    if (!showMap) return;
    let cancelled = false;
    placesService
      .listMapPins({ search: debouncedSearch || undefined, status: (status as PlaceStatus) || undefined, ...advFilters })
      .then((places) => {
        if (!cancelled) setMapPlaces(places);
      })
      .catch(() => {
        if (!cancelled) setMapPlaces([]);
      });
    return () => {
      cancelled = true;
    };
  }, [showMap, debouncedSearch, status, refreshTick, advFilters]);

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  // Sync carousel position with `page` state (e.g. when filters reset to 1)
  useEffect(() => {
    if (!carouselApi) return;
    if (carouselApi.selectedScrollSnap() === page - 1) return;
    skipNextSelect.current = true;
    carouselApi.scrollTo(page - 1, true);
  }, [carouselApi, page, totalPages]);

  // Listen to swipe / drag → setPage
  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => {
      if (skipNextSelect.current) {
        skipNextSelect.current = false;
        return;
      }
      setPage(carouselApi.selectedScrollSnap() + 1);
    };
    carouselApi.on("select", onSelect);
    return () => {
      carouselApi.off("select", onSelect);
    };
  }, [carouselApi]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title={t("nav.diary")}
        description={
          <>
            {t("places.subtitle")}{" "}
            <Link
              to="/descobrir"
              className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              {t("places.nearbyLink")}
            </Link>
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" data-testid="places-new-place-button">
              <Link to="/places/new" data-testid="places-new-place-link">
                {t("places.new")}
              </Link>
            </Button>
            <Button asChild data-testid="places-quick-entry-button">
              <Link to="/anotar">
                <Plus aria-hidden="true" />
                {t("quickEntry.title")}
              </Link>
            </Button>
          </div>
        }
      />

      <PlaceFilterPopover
        filters={advFilters}
        onApply={(f) => { setPage(1); setAdvFilters(f); }}
        search={search}
        onSearchChange={(v) => { setPage(1); setSearch(v); }}
        searchPlaceholder={t("places.search")}
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("places.filterByStatus")}>
        {[{ value: "" as const, label: t("places.all"), icon: "all" }, ...PLACE_STATUSES.map((s) => ({ value: s.value, label: t(`status.${s.value}`), icon: s.value }))].map(
          ({ value, label, icon }) => {
            const StatusIcon = STATUS_ICONS[icon];
            const active = status === value;
            return (
              <button
                key={icon}
                type="button"
                aria-pressed={active}
                onClick={() => { setPage(1); setStatus(value); }}
                className={chipClass(active)}
              >
                <StatusIcon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            );
          },
        )}
      </div>

      {!showMap && (
      <PageState
        loading={loading && !data}
        error={!loading ? error : ""}
        onRetry={() => setRefreshTick((value) => value + 1)}
        empty={!loading && !error && data?.count === 0}
        emptyTitle={debouncedSearch ? t("places.emptySearch.title") : t("places.empty.title")}
        emptyDescription={debouncedSearch ? t("places.emptySearch.description") : t("places.empty.description")}
        emptyAction={!debouncedSearch ? (
          // Outline: "Anotar" in the header is the screen's one coral action.
          <Button asChild variant="outline">
            <Link to="/places/new">{t("places.new")}</Link>
          </Button>
        ) : undefined}
      >
        {data && data.results.length > 0 ? (
          <Carousel
            aria-label={t("nav.diary")}
            className="w-full"
            opts={{ align: "start", dragFree: false, startIndex: page - 1 }}
            setApi={setCarouselApi}
          >
            <CarouselContent>
              {Array.from({ length: totalPages }, (_, i) => {
                const slidePage = i + 1;
                const cached = placePageCache.get(slidePage, debouncedSearch, status, advFilters)?.results;
                const slidePlaces = cached ?? (slidePage === loadedPage && loadedQueryKey === queryKey ? data.results : undefined);
                return (
                  <CarouselItem key={i}>
                    <div className="grid grid-cols-2 gap-4 p-1 sm:gap-5 md:grid-cols-4">
                      {slidePlaces
                        ? slidePlaces.map((place, idx) => (
                            <PlaceCard key={place.public_id} place={place} index={idx} onDeleted={() => setRefreshTick((t) => t + 1)} />
                          ))
                        : Array.from({ length: PAGE_SIZE }, (_, j) => (
                            <div key={j} className="overflow-hidden rounded-lg border border-border bg-surface">
                              <Skeleton className="aspect-[4/3] rounded-none" />
                              <div className="space-y-2 p-3">
                                <Skeleton className="h-4 w-3/4 rounded-full" />
                                <Skeleton className="h-3 w-1/2 rounded-full" />
                              </div>
                            </div>
                          ))}
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
          </Carousel>
        ) : null}
      </PageState>
      )}

      {!showMap && !error && data && totalPages > 1 && (
        <PaginationDots
          count={totalPages}
          current={page - 1}
          onChange={(idx) => carouselApi?.scrollTo(idx, reduceMotion)}
          ariaLabel={t("nav.diary")}
        />
      )}

      {showMap && <PlacesMap places={mapPlaces} />}

      {!error && data && data.count > 0 && (
        <div className="flex justify-center">
          <Button type="button" variant="outline" onClick={() => setShowMap((value) => !value)}>
            {showMap ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
            {showMap ? t("places.map.hide") : t("places.map.show")}
          </Button>
        </div>
      )}
    </div>
  );
}
