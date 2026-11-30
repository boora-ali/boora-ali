import { startTransition, Suspense, lazy, useEffect, useRef, useState, type ComponentType } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { placesService, placePageCache, type Page, type PlaceFilters } from "../services/places.service";
import type { Place, PlacePin, PlaceStatus } from "../types/place";
import { PLACE_STATUSES } from "../utils/constants";
import { PLACES_CHANGED_EVENT } from "../utils/places-state";
import { useDebounce } from "../hooks/useDebounce";
import { PlaceCard } from "../components/places/PlaceCard";
import { Button } from "@/components/ui/button";
import { Eye, Check, Star, X, BookOpen } from "lucide-react";
import { PlaceFilterPopover } from "../components/places/PlaceFilterPopover";
import { PlacesMap } from "../components/places/PlacesMap";
import { isSessionExpiredError } from "../services/api-errors";
import { PaginationDots } from "../components/ui/PaginationDots";
import { PageState } from "../components/ui/PageState";
import {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";

const AroundYouStrip = lazy(() =>
  import("../components/discovery/AroundYouStrip").then((m) => ({
    default: m.AroundYouStrip,
  })),
);

const PAGE_SIZE = 4;

const STATUS_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  want_to_visit: Eye,
  visited: Check,
  favorite: Star,
  would_not_return: X,
};

const STATUS_ACTIVE_CLASSES: Record<string, string> = {
  want_to_visit: "border-blue-600 bg-blue-600 text-white",
  visited: "border-yellow-500 bg-yellow-400 text-black",
  favorite: "border-primary bg-primary text-primary-foreground",
  would_not_return: "border-foreground bg-foreground text-background",
};

const STATUS_INACTIVE_CLASSES: Record<string, string> = {
  want_to_visit: "border-blue-600 bg-surface text-blue-700 hover:bg-blue-50",
  visited: "border-yellow-500 bg-surface text-yellow-800 hover:bg-yellow-100",
  favorite: "border-primary bg-surface text-primary hover:bg-primary/10",
  would_not_return: "border-foreground bg-surface text-foreground hover:bg-foreground/10",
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
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-[Impact,_Arial_Black,_system-ui,_sans-serif] text-4xl font-black leading-[0.82] tracking-[-0.06em] text-text uppercase">
            {t("places.title")}
          </h1>
          <p className="mt-2 text-xs font-black uppercase tracking-[0.12em] text-muted">{t("places.subtitle")}</p>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:flex-nowrap">
          <Link to="/collections" className="flex-1 sm:flex-none">
            <Button size="sm" variant="secondary" className="inline-flex items-center gap-1.5 w-full sm:w-auto">
              <BookOpen className="h-3.5 w-3.5" />
              {t("collections.title")}
            </Button>
          </Link>
          <Link to="/places/new" className="flex-1 sm:flex-none" data-testid="places-new-place-link">
            <Button size="sm" className="w-full sm:w-auto" data-testid="places-new-place-button">
              {t("places.new")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Compact lazy "Around you" discovery strip */}
      <Suspense fallback={null}>
        <AroundYouStrip />
      </Suspense>

      {/* Search + filter inline */}
      <PlaceFilterPopover
        filters={advFilters}
        onApply={(f) => { setPage(1); setAdvFilters(f); }}
        search={search}
        onSearchChange={(v) => { setPage(1); setSearch(v); }}
        searchPlaceholder={t("places.search")}
      />

      {/* Status filters */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => { setPage(1); setStatus(""); }}
          className={`border-[3px] px-3 py-1.5 text-sm font-bold shadow-[3px_3px_0_currentColor] transition-[transform,box-shadow,background-color,color] duration-150 hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_currentColor] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            status === ""
              ? "border-primary bg-primary text-primary-foreground"
              : "border-black bg-surface text-text hover:bg-muted/20"
          }`}
        >
          {t("places.all")}
        </button>
        {PLACE_STATUSES.map((s) => {
          const StatusIcon = STATUS_ICONS[s.value];
          return (
            <button
              key={s.value}
              onClick={() => { setPage(1); setStatus(s.value); }}
              className={`inline-flex items-center gap-1.5 border-[3px] px-3 py-1.5 text-sm font-bold shadow-[3px_3px_0_currentColor] transition-[transform,box-shadow,background-color,color] duration-150 hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_currentColor] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                status === s.value
                  ? STATUS_ACTIVE_CLASSES[s.value]
                  : STATUS_INACTIVE_CLASSES[s.value]
              }`}
            >
              {StatusIcon && <StatusIcon className="h-3.5 w-3.5" />}
              {t(`status.${s.value}`)}
            </button>
          );
        })}
      </div>

      <PageState
        loading={loading && !data}
        error={!loading ? error : ""}
        empty={!loading && !error && data?.count === 0}
        emptyTitle={debouncedSearch ? t("places.emptySearch.title") : t("places.empty.title")}
        emptyDescription={debouncedSearch ? t("places.emptySearch.description") : t("places.empty.description")}
        emptyAction={!debouncedSearch ? (
          <Link to="/places/new">
            <Button>{t("places.new")}</Button>
          </Link>
        ) : undefined}
      >
        {data && data.results.length > 0 ? (
          <Carousel
            aria-label={t("places.title")}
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
                    <div className="grid grid-cols-2 gap-6 p-1 pb-3 pr-3 md:grid-cols-4">
                      {slidePlaces
                        ? slidePlaces.map((place, idx) => (
                            <PlaceCard key={place.public_id} place={place} index={idx} onDeleted={() => setRefreshTick((t) => t + 1)} />
                          ))
                        : Array.from({ length: PAGE_SIZE }, (_, j) => (
                            <div
                              key={j}
                              className="h-64 border-[3px] border-border bg-muted-foreground/10 shadow-[6px_6px_0_currentColor] animate-pulse"
                            />
                          ))}
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
          </Carousel>
        ) : null}
      </PageState>

      {!error && data && totalPages > 1 && (
        <PaginationDots
          count={totalPages}
          current={page - 1}
          onChange={(idx) => carouselApi?.scrollTo(idx)}
          ariaLabel={t("places.title")}
        />
      )}

      {!loading && !error && data && data.count > 0 && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowMap((value) => !value)}
          >
            {showMap ? t("places.map.hide") : t("places.map.show")}
          </Button>
        </div>
      )}

      {!loading && !error && data && data.count > 0 && showMap && (
        <PlacesMap places={mapPlaces} />
      )}
    </div>
  );
}
