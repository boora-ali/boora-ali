import { api } from "./api";
import type { VisitItemType } from "../types/visit-item";

export interface QuickEntryItemPayload {
  name: string;
  price?: number | string | null;
  type?: VisitItemType;
  rating?: number | null;
  notes?: string;
  would_order_again?: boolean | null;
}

export type QuickEntryPlace = { public_id: string } | { name: string; address?: string };

export interface QuickEntryPayload {
  place: QuickEntryPlace;
  visited_at?: string;
  overall_rating?: number | null;
  environment_rating?: number | null;
  service_rating?: number | null;
  would_return?: boolean | null;
  general_notes?: string;
  items?: QuickEntryItemPayload[];
}

export interface QuickEntryResponse {
  place_public_id: string;
  visit_public_id: string;
  item_public_ids: string[];
}

function normalizePrice(price: number | string | null | undefined): string | undefined {
  if (price == null) return undefined;
  const s = String(price).trim().replace(",", ".");
  return s === "" ? undefined : s;
}

export const quickEntryService = {
  create: (payload: QuickEntryPayload) =>
    api
      .post<QuickEntryResponse>("/quick-entry/", {
        ...payload,
        // Only the fields quick-entry accepts: form rows may carry public_id / photo.
        items: payload.items?.map(({ name, price, type, rating, notes, would_order_again }) => ({
          name, type, rating, notes, would_order_again, price: normalizePrice(price),
        })),
      })
      .then((r) => r.data),
};
