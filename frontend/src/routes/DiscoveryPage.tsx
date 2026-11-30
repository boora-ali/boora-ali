import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SectionLoading } from "../components/ui/SectionLoading";
import { LocationFlow } from "../components/discovery/LocationFlow";
import { DiscoveryMap } from "../components/discovery/DiscoveryMap";
import { BundleStrip } from "../components/discovery/BundleStrip";
import { LabelChips } from "../components/discovery/LabelChips";
import { SearchBox } from "../components/discovery/SearchBox";
import {
  loadSessionCoords,
  saveSessionCoords,
  useDiscovery,
  useSaveDiscovered,
  type CoarseCoords,
} from "../hooks/useDiscovery";
import type { DiscoveredPlace, DiscoveryBBox } from "../types/discovery";

function defaultBBoxAround(coords: CoarseCoords): DiscoveryBBox {
  const delta = 0.018;
  return {
    south: Number((coords.lat - delta).toFixed(3)),
    west: Number((coords.lng - delta).toFixed(3)),
    north: Number((coords.lat + delta).toFixed(3)),
    east: Number((coords.lng + delta).toFixed(3)),
  };
}

export default function DiscoveryPage() {
  const { t } = useTranslation();
  const [coords, setCoords] = useState<CoarseCoords | null>(() =>
    loadSessionCoords(),
  );
  const [searchBBox, setSearchBBox] = useState<DiscoveryBBox | null>(null);
  const [visibleBBox, setVisibleBBox] = useState<DiscoveryBBox | null>(null);
  const [labels, setLabels] = useState<string[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  const effectiveBBox = useMemo(() => {
    if (visibleBBox) return visibleBBox;
    if (searchBBox) return searchBBox;
    return coords ? defaultBBoxAround(coords) : null;
  }, [visibleBBox, searchBBox, coords]);

  const { data, isLoading, isRateLimited, refetch, markSaved } = useDiscovery({
    lat: searchBBox ? undefined : coords?.lat,
    lng: searchBBox ? undefined : coords?.lng,
    bbox: searchBBox,
    labels,
    enabled: Boolean(coords),
  });

  const { mutateAsync: savePlace, savingId } = useSaveDiscovered();

  const handleLocationReady = (next: CoarseCoords) => {
    saveSessionCoords(next);
    setSearchBBox(null);
    setVisibleBBox(defaultBBoxAround(next));
    setCoords(next);
  };

  const handleToggleLabel = (label: string) => {
    setLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label],
    );
  };

  const handleSave = async (place: DiscoveredPlace) => {
    try {
      const res = await savePlace({
        externalSource: place.external_source,
        externalId: place.external_id,
      });
      markSaved(place.external_id, res.place.public_id);
      toast.success(t("discovery.savedToast"));
    } catch {
      toast.error(t("discovery.saveError"));
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-8 pt-4 space-y-5 md:pb-12">
      <Helmet>
        <title>{t("discovery.title")} — Boora Ali</title>
      </Helmet>

      <header className="flex flex-wrap items-end justify-between gap-3 border-b-[3px] border-foreground pb-3">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-text">
            {t("discovery.title")}
          </h1>
          <p className="text-sm font-medium text-muted">
            {t("discovery.subtitle")}
          </p>
        </div>
        {coords && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCoords(null);
              setSearchBBox(null);
            }}
          >
            <MapPin className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {coords.label || t("discovery.location.changeArea")}
          </Button>
        )}
      </header>

      {!coords ? (
        <LocationFlow onLocationReady={handleLocationReady} />
      ) : (
        <>
          <SearchBox
            bbox={effectiveBBox}
            labels={labels}
            savingId={savingId}
            onSave={handleSave}
            onSelectPlace={(p) => setSelectedPlaceId(p.external_id)}
          />

          <LabelChips
            selected={labels}
            friendsSupported={data?.friends_supported ?? false}
            onToggle={handleToggleLabel}
          />

          {isRateLimited && (
            <div
              role="status"
              className="border-[3px] border-foreground bg-amber-100 px-3 py-2 text-xs font-bold text-black"
            >
              {t("discovery.rateLimited")}
            </div>
          )}

          {isLoading && !data ? (
            <SectionLoading message={t("common.loading")} />
          ) : data ? (
            <BundleStrip
              status={data.status}
              places={data.places}
              bundles={data.bundles}
              savingId={savingId}
              onSave={handleSave}
              onRetry={refetch}
              onSelectPlace={(p) => setSelectedPlaceId(p.external_id)}
            />
          ) : null}

          <DiscoveryMap
            center={coords}
            places={data?.places ?? []}
            selectedPlaceId={selectedPlaceId}
            onBoundsReady={(b) => setVisibleBBox(b)}
            onSearchArea={(bbox) => {
              setVisibleBBox(bbox);
              setSearchBBox(bbox);
            }}
            onSelectPlace={(p) => setSelectedPlaceId(p.external_id)}
          />
        </>
      )}
    </main>
  );
}
