import type { Place } from "./place";

export type DiscoveryStatus = "ok" | "resting" | "unavailable";
export type DiscoverySearchExternalStatus = DiscoveryStatus | "skipped";

export interface DiscoveryBBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface DiscoveredPlace {
  external_source: string;
  external_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  categories: string[];
  raw_categories?: string[];
  cuisine: string[];
  diet: {
    vegan?: boolean;
    vegetarian?: boolean;
  };
  opening_hours: string | null;
  is_open: boolean | null;
  score: number;
  distance_m: number;
  in_diary: boolean;
  diary_place_public_id: string | null;
  community_rating: number | null;
  community_rater_count: number;
  friends_count: number;
}

export interface DiscoveryBundle {
  key: string;
  title: string;
  params: Record<string, string>;
  place_ids: string[];
}

export interface DiscoveryResponse {
  status: DiscoveryStatus;
  friends_supported: boolean;
  places: DiscoveredPlace[];
  bundles: DiscoveryBundle[];
}

export interface DiscoverySearchResponse {
  diary: Place[];
  around: DiscoveredPlace[];
  external_status: DiscoverySearchExternalStatus;
  friends_supported: boolean;
}

export interface DiscoveryConfigResponse {
  enabled: boolean;
  friends_supported: boolean;
}

export interface SaveDiscoveredResponse {
  created: boolean;
  place: Place;
}
