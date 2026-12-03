import type { Place } from "../types/place";

/** One quiet meta line for place cards: categories, then the first part of the address. */
export function placeMetaLine(place: Place): string {
  const categories = place.categories?.map((category) => category.name).join(", ") || place.category || "";
  const area = place.address?.split(",")[0]?.trim() ?? "";
  return [categories, area].filter(Boolean).join(" · ");
}
