import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { discoveryService, formatBBox } from "../services/discovery.service";
import type {
  DiscoveryBBox,
  DiscoveryConfigResponse,
  DiscoveryResponse,
  DiscoverySearchResponse,
  SaveDiscoveredResponse,
} from "../types/discovery";
import { notifyPlacesChanged } from "../utils/places-state";

export const DISCOVERY_SESSION_COORDS_KEY = "boraali_discovery_session_coords";

export interface CoarseCoords {
  lat: number;
  lng: number;
  label?: string;
}

export function saveSessionCoords(coords: CoarseCoords): void {
  try {
    const rounded: CoarseCoords = {
      lat: Number(coords.lat.toFixed(3)),
      lng: Number(coords.lng.toFixed(3)),
      label: coords.label,
    };
    window.sessionStorage.setItem(
      DISCOVERY_SESSION_COORDS_KEY,
      JSON.stringify(rounded),
    );
  } catch {
    // ignore storage errors
  }
}

export function loadSessionCoords(): CoarseCoords | null {
  try {
    const raw = window.sessionStorage.getItem(DISCOVERY_SESSION_COORDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoarseCoords;
    if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

let cachedConfig: DiscoveryConfigResponse | null = null;

export function getCachedDiscoveryConfig(): DiscoveryConfigResponse | null {
  return cachedConfig;
}

export function setCachedDiscoveryConfig(
  config: DiscoveryConfigResponse | null,
): void {
  cachedConfig = config;
}

export function resetDiscoveryConfigCache(): void {
  cachedConfig = null;
}

export function useDiscoveryConfig(enabled = true) {
  const [config, setConfig] = useState<DiscoveryConfigResponse | null>(cachedConfig);
  const [isLoading, setIsLoading] = useState(enabled && cachedConfig === null);

  useEffect(() => {
    if (!enabled || cachedConfig !== null) return;
    const controller = new AbortController();
    discoveryService
      .getConfig(controller.signal)
      .then((res) => {
        cachedConfig = res;
        setConfig(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConfig({ enabled: false, friends_supported: false });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });
    return () => controller.abort();
  }, [enabled]);

  return { data: config, isLoading };
}

export interface UseDiscoveryParams {
  lat?: number;
  lng?: number;
  bbox?: DiscoveryBBox | null;
  labels?: string[];
  enabled?: boolean;
}

export function useDiscovery(params: UseDiscoveryParams) {
  const { lat, lng, bbox, labels = [], enabled = true } = params;
  const hasLocation =
    Boolean(bbox) || (lat !== undefined && lng !== undefined);
  const queryKey = hasLocation
    ? `${bbox ? formatBBox(bbox) : `${lat?.toFixed(3)},${lng?.toFixed(3)}`}|${labels.join(",")}`
    : "";

  const [state, setState] = useState<{
    data: DiscoveryResponse | null;
    isLoading: boolean;
    isRateLimited: boolean;
    error: unknown;
  }>({
    data: null,
    isLoading: false,
    isRateLimited: false,
    error: null,
  });

  const [tick, setTick] = useState(0);
  const lastFetchedKeyRef = useRef<string>("");

  const refetch = useCallback(() => {
    lastFetchedKeyRef.current = "";
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !hasLocation || !queryKey) return;
    const runKey = `${queryKey}#${tick}`;
    if (lastFetchedKeyRef.current === runKey) return;
    lastFetchedKeyRef.current = runKey;

    const controller = new AbortController();

    discoveryService
      .discover(
        {
          lat,
          lng,
          bbox: bbox ?? undefined,
          labels,
        },
        controller.signal,
      )
      .then((res) => {
        if (!controller.signal.aborted) {
          setState({
            data: res,
            isLoading: false,
            isRateLimited: false,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const is429 = axios.isAxiosError(err) && err.response?.status === 429;
        setState((prev) => ({
          // Preserve last loaded results on 429 rate-limit as required by spec
          data: is429 ? prev.data : prev.data,
          isLoading: false,
          isRateLimited: is429,
          error: err,
        }));
      });

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((prev) => ({
      ...prev,
      isLoading: true,
      isRateLimited: false,
      error: null,
    }));

    return () => controller.abort();
  }, [enabled, hasLocation, queryKey, tick, lat, lng, bbox, labels]);

  const markSaved = useCallback((externalId: string, diaryPlacePublicId: string) => {
    setState((prev) => {
      if (!prev.data) return prev;
      return {
        ...prev,
        data: {
          ...prev.data,
          places: prev.data.places.map((p) =>
            p.external_id === externalId
              ? { ...p, in_diary: true, diary_place_public_id: diaryPlacePublicId }
              : p,
          ),
        },
      };
    });
  }, []);

  return {
    data: state.data,
    isLoading: state.isLoading,
    isRateLimited: state.isRateLimited,
    error: state.error,
    refetch,
    markSaved,
  };
}

export interface UseDiscoverySearchParams {
  q: string;
  bbox: DiscoveryBBox | null;
  labels?: string[];
  enabled?: boolean;
}

export function useDiscoverySearch(params: UseDiscoverySearchParams) {
  const { q, bbox, labels = [], enabled = true } = params;
  const trimmed = q.trim();
  const canRun = enabled && Boolean(bbox) && trimmed.length > 0;
  const queryKey = canRun && bbox ? `${trimmed}|${formatBBox(bbox)}|${labels.join(",")}` : "";

  const [state, setState] = useState<{
    data: DiscoverySearchResponse | null;
    isLoading: boolean;
    error: unknown;
  }>({
    data: null,
    isLoading: false,
    error: null,
  });

  useEffect(() => {
    if (!canRun || !bbox || !queryKey) return;
    const controller = new AbortController();

    discoveryService
      .search({ q: trimmed, bbox, labels }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setState({ data: res, isLoading: false, error: null });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState((prev) => ({ ...prev, isLoading: false, error: err }));
        }
      });

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    return () => controller.abort();
  }, [canRun, queryKey, trimmed, bbox, labels]);

  return {
    data: canRun ? state.data : null,
    isLoading: canRun ? state.isLoading : false,
    error: canRun ? state.error : null,
  };
}

export function useSaveDiscovered() {
  const [savingId, setSavingId] = useState<string | null>(null);

  const mutateAsync = useCallback(
    async (input: {
      externalSource: string;
      externalId: string;
    }): Promise<SaveDiscoveredResponse> => {
      setSavingId(input.externalId);
      try {
        const res = await discoveryService.save(
          input.externalSource,
          input.externalId,
        );
        notifyPlacesChanged();
        return res;
      } finally {
        setSavingId(null);
      }
    },
    [],
  );

  return {
    mutateAsync,
    savingId,
    isPending: savingId !== null,
  };
}
