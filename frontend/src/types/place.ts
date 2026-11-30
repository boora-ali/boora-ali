export type PlaceStatus = "want_to_visit" | "visited" | "favorite" | "would_not_return";
export type PlaceCoordsStatus = "pending" | "resolved" | "failed";

export interface Category {
  public_id: string;
  name: string;
}

export interface Place {
  public_id: string;
  name: string;
  categories?: Category[] | null;
  /** @deprecated Compatibility with responses cached before the categories migration. */
  category?: string;
  address: string;
  instagram_url?: string;
  maps_url?: string;
  coords_status?: PlaceCoordsStatus;
  latitude?: string | null;
  longitude?: string | null;
  status: PlaceStatus;
  notes?: string;
  cover_photo?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  avg_rating?: number | null;
  external_source?: string | null;
  external_id?: string | null;
}

export interface PlacePin {
  public_id: string;
  name: string;
  categories?: Category[] | null;
  category?: string | null;
  address?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  status: PlaceStatus;
}

export interface PlaceConsumablesSummary {
  consumables_count: number;
  average_consumable_rating: number | null;
  total_consumed_amount: string | null;
}
