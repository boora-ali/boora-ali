import { z } from "zod";
import { isGoogleMapsUrl } from "../utils/url";

const PLACE_STATUSES = ["want_to_visit", "visited", "favorite", "would_not_return"] as const;

export const placeSchema = z.object({
  name: z.string().trim().min(1, "placeForm.nameRequired").max(200),
  category_ids: z.array(z.string().uuid()).optional(),
  address: z.string().max(300).optional(),
  instagram_url: z.string().max(200).optional(),
  maps_url: z.string().max(2000).optional(),
  /** "Onde fica?": one input; a Google Maps link goes to maps_url, anything else to address. */
  where: z
    .string()
    .max(2000)
    .optional()
    .refine((v) => !v || isGoogleMapsUrl(v.trim()) || v.trim().length <= 300, "placeForm.addressTooLong"),
  status: z.enum(PLACE_STATUSES),
  notes: z.string().max(5000).optional(),
  latitude: z.string().nullable().optional(),
  longitude: z.string().nullable().optional(),
});

export type PlaceFormValues = z.infer<typeof placeSchema>;
