import { api } from "./api";
import type {
  DiscoveryBBox,
  DiscoveryConfigResponse,
  DiscoveryResponse,
  DiscoverySearchResponse,
  SaveDiscoveredResponse,
} from "../types/discovery";

// Snap to a 0.001° grid rounding *outward* (floor south/west, ceil north/east).
// Nearest-rounding (toFixed) can shrink a small high-zoom viewport to zero area.
const snap = (value: number, fn: (n: number) => number): string =>
  (fn(Math.round(value * 1e9) / 1e6) / 1e3).toFixed(3);

export function formatBBox(bbox: DiscoveryBBox): string {
  return [
    snap(bbox.south, Math.floor),
    snap(bbox.west, Math.floor),
    snap(bbox.north, Math.ceil),
    snap(bbox.east, Math.ceil),
  ].join(",");
}

export const discoveryService = {
  async getConfig(signal?: AbortSignal): Promise<DiscoveryConfigResponse> {
    const res = await api.get<DiscoveryConfigResponse>("/discovery/config/", {
      signal,
    });
    return res.data;
  },

  async discover(
    params: {
      lat?: number;
      lng?: number;
      bbox?: DiscoveryBBox;
      labels?: string[];
    },
    signal?: AbortSignal,
  ): Promise<DiscoveryResponse> {
    const query: Record<string, string> = {};
    if (params.bbox) {
      query.bbox = formatBBox(params.bbox);
    } else if (params.lat !== undefined && params.lng !== undefined) {
      query.lat = params.lat.toFixed(3);
      query.lng = params.lng.toFixed(3);
    }
    if (params.labels && params.labels.length > 0) {
      query.labels = params.labels.join(",");
    }
    const res = await api.get<DiscoveryResponse>("/discovery/", {
      params: query,
      signal,
    });
    return res.data;
  },

  async search(
    params: {
      q: string;
      bbox: DiscoveryBBox;
      labels?: string[];
    },
    signal?: AbortSignal,
  ): Promise<DiscoverySearchResponse> {
    const query: Record<string, string> = {
      q: params.q,
      bbox: formatBBox(params.bbox),
    };
    if (params.labels && params.labels.length > 0) {
      query.labels = params.labels.join(",");
    }
    const res = await api.get<DiscoverySearchResponse>("/discovery/search/", {
      params: query,
      signal,
    });
    return res.data;
  },

  async save(
    externalSource: string,
    externalId: string,
  ): Promise<SaveDiscoveredResponse> {
    const res = await api.post<SaveDiscoveredResponse>("/discovery/save/", {
      external_source: externalSource,
      external_id: externalId,
    });
    return res.data;
  },
};
