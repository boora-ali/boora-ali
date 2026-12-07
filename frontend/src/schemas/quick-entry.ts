import { z } from "zod";
import { visitItemRowSchema } from "./visit";

/** Existing diary place (`public_id`) or a new one known only by name. */
export const pickedPlaceSchema = z.object({
  public_id: z.string().optional(),
  name: z.string(),
});

export const quickEntrySchema = z.object({
  place: pickedPlaceSchema
    .nullable()
    .refine((place) => place !== null && place.name.trim() !== "", { message: "quickEntry.placeRequired" }),
  would_return: z.boolean().nullable(),
  overall_rating: z.number().min(0).max(10).nullable(),
  items: z.array(visitItemRowSchema),
});

export type PickedPlace = z.infer<typeof pickedPlaceSchema>;
export type QuickEntryValues = z.infer<typeof quickEntrySchema>;
