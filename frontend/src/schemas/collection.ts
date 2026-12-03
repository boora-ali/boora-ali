import { z } from "zod";

export const collectionSchema = z.object({
  emoji: z.string().trim().max(4),
  name: z.string().trim().min(1, "collections.nameRequired").max(100),
  description: z.string().trim().max(500),
});

export type CollectionFormValues = z.infer<typeof collectionSchema>;
