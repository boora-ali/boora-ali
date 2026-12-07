import { z } from "zod";

export const VISIT_ITEM_TYPES = ["sweet", "savory", "drink", "coffee", "juice", "dessert", "other"] as const;

/**
 * One inline item row. `key` is a client-only id for React keys (never sent).
 * `photo`: File = new upload, "" = removed, string URL = existing.
 */
export const visitItemRowSchema = z
  .object({
    key: z.string(),
    public_id: z.string().optional(),
    name: z.string().max(200),
    price: z.string(),
    type: z.enum(VISIT_ITEM_TYPES),
    rating: z.number().min(0).max(10).nullable(),
    notes: z.string().max(5000),
    would_order_again: z.boolean().nullable(),
    photo: z.custom<string | File>().optional(),
  })
  .superRefine((row, ctx) => {
    if (row.name.trim() !== "" || isBlankRow(row)) return;
    ctx.addIssue({ code: "custom", path: ["name"], message: "visitItemForm.nameRequired" });
  });

export const visitSchema = z.object({
  visited_at: z.string().min(1),
  environment_rating: z.number().min(0).max(10).nullable(),
  service_rating: z.number().min(0).max(10).nullable(),
  overall_rating: z.number().min(0).max(10).nullable(),
  would_return: z.boolean().nullable(),
  general_notes: z.string().max(5000).optional(),
  items: z.array(visitItemRowSchema),
});

export type VisitItemRowValue = z.infer<typeof visitItemRowSchema>;
export type VisitFormValues = z.infer<typeof visitSchema>;

/** A row as sent to the API: no client key, trimmed name, blank price → null. */
export type ItemPayload = Omit<VisitItemRowValue, "key" | "price"> & { price: string | null };

export function toItemPayload({ key: _key, price, ...row }: VisitItemRowValue): ItemPayload {
  const trimmed = price.trim();
  return { ...row, name: row.name.trim(), price: trimmed === "" ? null : trimmed };
}

let rowSeq = 0;
export function newRowKey(): string {
  rowSeq += 1;
  return `row-${Date.now().toString(36)}-${rowSeq}`;
}

export function emptyItemRow(): VisitItemRowValue {
  return {
    key: newRowKey(),
    name: "",
    price: "",
    type: "other",
    rating: null,
    notes: "",
    would_order_again: null,
  };
}

/** A row with nothing typed in it is ignored on submit instead of failing validation. */
export function isBlankRow(row: Omit<VisitItemRowValue, "key">): boolean {
  return (
    row.name.trim() === "" &&
    !row.public_id &&
    row.price.trim() === "" &&
    row.rating == null &&
    row.notes.trim() === "" &&
    row.would_order_again == null &&
    !(row.photo instanceof File)
  );
}
