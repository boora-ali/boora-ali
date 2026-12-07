import { api } from "./api";
import { toFormData, hasFile, stripStringImages } from "./form-data";
import type { VisitItem } from "../types/visit-item";

type VisitItemPayload = Partial<Omit<VisitItem, "photo" | "price">> & { photo?: string | File; price?: number | string | null };

/**
 * `clearPrice` (updates): an explicit `price: null` is sent so PATCH clears the stored
 * price — as `null` in JSON, as "" in multipart (DRF reads a blank nullable field as null).
 * On create a null price is simply omitted.
 */
function toPayload(data: VisitItemPayload, { clearPrice = false } = {}) {
  const { price, ...rest } = data;
  const normalized: Record<string, unknown> = { ...rest };
  if (price != null) normalized.price = String(price);
  else if (price === null && clearPrice) normalized.price = null;
  const d = stripStringImages(normalized);
  if (!hasFile(d)) return d;
  if (d.price === null) d.price = "";
  return toFormData(d);
}

export const visitItemsService = {
  create: (visitPublicId: string, data: VisitItemPayload) =>
    api.post<VisitItem>(`/visits/${visitPublicId}/items/`, toPayload(data)).then((r) => r.data),

  update: (publicId: string, data: VisitItemPayload) =>
    api.patch<VisitItem>(`/visit-items/${publicId}/`, toPayload(data, { clearPrice: true })).then((r) => r.data),

  remove: (publicId: string) => api.delete(`/visit-items/${publicId}/`),

  restore: (publicId: string) =>
    api.post(`/visit-items/${publicId}/restore/`).then(() => undefined),
};
