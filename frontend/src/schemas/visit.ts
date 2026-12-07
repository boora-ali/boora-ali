import { z } from "zod";

const VISIT_ITEM_TYPES = ["sweet", "savory", "drink", "coffee", "juice", "dessert", "other"] as const;

export const visitItemSchema = z.object({
  name: z.string().trim().min(1, "visitItemForm.nameRequired").max(200),
  type: z.enum(VISIT_ITEM_TYPES),
  rating: z.number().min(0).max(10).nullable(),
  price: z.number().nullable().optional(),
  notes: z.string().max(5000).optional(),
  would_order_again: z.boolean().nullable(),
});

export const visitSchema = z.object({
  visited_at: z.string().min(1),
  environment_rating: z.number().min(0).max(10).nullable(),
  service_rating: z.number().min(0).max(10).nullable(),
  overall_rating: z.number().min(0).max(10).nullable(),
  would_return: z.boolean().nullable(),
  general_notes: z.string().max(5000).optional(),
});

export type VisitItemFormValues = z.infer<typeof visitItemSchema>;
export type VisitFormValues = z.infer<typeof visitSchema>;
