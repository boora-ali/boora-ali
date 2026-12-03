import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { maplibregl } from "../../lib/maplibre";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DiscoveredPlace, DiscoveryBBox } from "../../types/discovery";
import { isMotionReduced } from "../../hooks/useReducedMotion";

const TILES_ORIGIN = "https://tiles.openfreemap.org";
const MAP_STYLE = "/_tiles/styles/bright";
const SOURCE_ID = "discovered-places";

interface DiscoveryMapProps {
  center: { lat: number; lng: number };
  places: DiscoveredPlace[];
  selectedPlaceId?: string | null;
  onSearchArea: (bbox: DiscoveryBBox) => void;
  onBoundsReady?: (bbox: DiscoveryBBox) => void;
  onSelectPlace?: (place: DiscoveredPlace) => void;
}

function toGeoJson(places: DiscoveredPlace[]) {
  return {
    type: "FeatureCollection" as const,
    features: places.map((p) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [p.lng, p.lat],
      },
      properties: {
        external_id: p.external_id,
        name: p.name,
        in_diary: p.in_diary ? 1 : 0,
        category: p.categories[0] || "",
      },
    })),
  };
}

function readBBoxFromMap(map: maplibregl.Map): DiscoveryBBox | null {
  if (typeof map.getBounds !== "function") return null;
  const bounds = map.getBounds();
  if (!bounds) return null;
  return {
    south: Number(bounds.getSouth().toFixed(3)),
    west: Number(bounds.getWest().toFixed(3)),
    north: Number(bounds.getNorth().toFixed(3)),
    east: Number(bounds.getEast().toFixed(3)),
  };
}

export function DiscoveryMap({
  center,
  places,
  selectedPlaceId,
  onSearchArea,
  onBoundsReady,
  onSelectPlace,
}: DiscoveryMapProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const programmaticMoveRef = useRef(true);
  const placesRef = useRef(places);
  const onSelectPlaceRef = useRef(onSelectPlace);
  const onBoundsReadyRef = useRef(onBoundsReady);

  const [areaMoved, setAreaMoved] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    placesRef.current = places;
  }, [places]);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
  }, [onSelectPlace]);

  useEffect(() => {
    onBoundsReadyRef.current = onBoundsReady;
  }, [onBoundsReady]);

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLE,
        center: [center.lng, center.lat],
        zoom: 14,
        attributionControl: false,
        transformRequest: (url) => ({
          url: url.startsWith(TILES_ORIGIN)
            ? `${window.location.origin}/_tiles${url.slice(TILES_ORIGIN.length)}`
            : url,
        }),
      });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) setMapError(true);
      });
      return () => {
        cancelled = true;
      };
    }

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: "Powered by Geoapify · © OpenStreetMap contributors · © Overture Maps Foundation",
      }),
      "bottom-right",
    );

    map.once("load", () => {
      loadedRef.current = true;
      if (typeof map.addSource === "function") {
        map.addSource(SOURCE_ID, {
          type: "geojson",
          data: toGeoJson(placesRef.current),
          cluster: true,
          clusterMaxZoom: 14,
          clusterRadius: 45,
        });
      }
      if (typeof map.addLayer === "function") {
        // Cluster circles (neo-brutalist brand red)
        map.addLayer({
          id: "discovery-clusters",
          type: "circle",
          source: SOURCE_ID,
          filter: ["has", "point_count"],
          paint: {
            "circle-color": "#E03A3E",
            "circle-radius": 18,
            "circle-stroke-width": 3,
            "circle-stroke-color": "#000000",
          },
        });
        map.addLayer({
          id: "discovery-cluster-count",
          type: "symbol",
          source: SOURCE_ID,
          filter: ["has", "point_count"],
          layout: {
            "text-field": "{point_count_abbreviated}",
            "text-size": 12,
          },
          paint: {
            "text-color": "#FFFFFF",
          },
        });
        // Discovered pins (distinct from diary status pins: brand red vs black for already in diary)
        map.addLayer({
          id: "discovery-unclustered",
          type: "circle",
          source: SOURCE_ID,
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": [
              "case",
              ["==", ["get", "in_diary"], 1],
              "#000000",
              "#E03A3E",
            ],
            "circle-radius": 8,
            "circle-stroke-width": 3,
            "circle-stroke-color": "#FFFFFF",
          },
        });
      }

      const initialBBox = readBBoxFromMap(map);
      if (initialBBox) {
        onBoundsReadyRef.current?.(initialBBox);
      }
      programmaticMoveRef.current = false;
    });

    map.on("moveend", () => {
      if (programmaticMoveRef.current) {
        programmaticMoveRef.current = false;
        return;
      }
      setAreaMoved(true);
    });

    mapRef.current = map;

    return () => {
      cancelled = true;
      loadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [center.lat, center.lng]);

  // Update GeoJSON data whenever places change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || typeof map.getSource !== "function") {
      return;
    }
    const src = map.getSource(SOURCE_ID) as
      | { setData?: (d: unknown) => void }
      | undefined;
    src?.setData?.(toGeoJson(places));
  }, [places]);

  // Fly to selected place
  useEffect(() => {
    if (!selectedPlaceId || !mapRef.current) return;
    const match = places.find((p) => p.external_id === selectedPlaceId);
    if (!match) return;
    programmaticMoveRef.current = true;
    mapRef.current.flyTo({ center: [match.lng, match.lat], zoom: 16, animate: !isMotionReduced() });
  }, [selectedPlaceId, places]);

  const handleSearchThisArea = () => {
    const map = mapRef.current;
    const bbox = map ? readBBoxFromMap(map) : null;
    setAreaMoved(false);
    if (bbox) {
      onSearchArea(bbox);
    } else {
      // Fallback bbox around center (~2km) if map bounds unavailable
      const delta = 0.018;
      onSearchArea({
        south: Number((center.lat - delta).toFixed(3)),
        west: Number((center.lng - delta).toFixed(3)),
        north: Number((center.lat + delta).toFixed(3)),
        east: Number((center.lng + delta).toFixed(3)),
      });
    }
  };

  return (
    <div className="relative border border-border bg-surface shadow-soft rounded-lg">
      {mapError ? (
        <div
          className="flex h-[200px] w-full items-center justify-center px-4 text-center text-sm text-muted sm:h-[240px]"
          data-testid="discovery-map-fallback"
        >
          {t("places.map.webglUnavailable")}
        </div>
      ) : (
        <div
          ref={containerRef}
          className="h-[340px] w-full sm:h-[420px]"
          data-testid="discovery-map"
        />
      )}

      {!mapError && areaMoved && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
          <Button
            type="button"
            size="sm"
            onClick={handleSearchThisArea}
            className="pointer-events-auto"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t("discovery.searchThisArea")}
          </Button>
        </div>
      )}

      {/* Pin legend + required provider attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-2 text-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-text">
            <span className="inline-block h-3 w-3 rounded-full bg-primary" />
            {t("discovery.aroundYou")}
          </span>
          <span className="inline-flex items-center gap-1.5 text-text">
            <span className="inline-block h-3 w-3 border border-border bg-foreground rounded-lg" />
            {t("discovery.inYourDiary")}
          </span>
        </div>
        <span className="text-muted">{t("discovery.attribution")}</span>
      </div>
    </div>
  );
}
