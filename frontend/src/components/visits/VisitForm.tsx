import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImageIcon } from "lucide-react";
import { useForm, useWatch, type PathValue } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format, isToday } from "date-fns";
import type { VisitItem } from "../../types/visit-item";
import { DateTimePicker } from "../ui/DateTimePicker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Form } from "@/components/ui/form";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { CharacterCount } from "../ui/CharacterCount";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { PageHeader } from "../ui/PageHeader";
import { MoreDetails } from "../ui/MoreDetails";
import { RatingLevel } from "../ui/RatingLevel";
import { YesNoChoice } from "../ui/YesNoChoice";
import { DraftBanner } from "../ui/DraftBanner";
import { VisitItemRow } from "./VisitItemRow";
import { useImagePreview } from "../../hooks/useImagePreview";
import { useFormDraft } from "../../hooks/useFormDraft";
import { reportApiError } from "../../utils/form-api-error";
import { validateImageFile, ALLOWED_IMAGE_ACCEPT } from "../../utils/url";
import {
  emptyItemRow,
  isBlankRow,
  newRowKey,
  visitSchema,
  type VisitFormValues,
  type VisitItemRowValue,
} from "../../schemas/visit";
import type { Visit } from "../../types/visit";

export type VisitPayload = Omit<VisitFormValues, "items"> & { photo?: string | File };
export type ItemPayload = Omit<VisitItemRowValue, "key" | "price"> & { price: string | null };
type InitialItem = Partial<Omit<VisitItem, "photo" | "price">> & { photo?: string | File; price?: number | string | null };

type Props = {
  initial?: Partial<Visit>;
  initialItems?: InitialItem[];
  /** Shows the title "New visit to {place}". */
  placeName?: string;
  /** Enables autosaved drafts under `draft:<draftKey>` (e.g. "visit:new:<placeId>"). */
  draftKey?: string;
  onSubmit: (visit: VisitPayload, items: ItemPayload[]) => Promise<void>;
  onDirtyChange?: (isDirty: boolean) => void;
  /**
   * Removing a row that already exists on the server. The row disappears at once; call
   * `restoreRow` (e.g. from an Undo toast) to put it back. Rejecting also puts it back.
   */
  onRemoveSavedItem?: (item: ItemPayload, restoreRow: () => void) => Promise<void>;
};

function toRow(item: InitialItem): VisitItemRowValue {
  return {
    ...emptyItemRow(),
    public_id: item.public_id,
    name: item.name ?? "",
    price: item.price != null ? String(item.price) : "",
    type: item.type ?? "other",
    rating: item.rating ?? null,
    notes: item.notes ?? "",
    would_order_again: item.would_order_again ?? null,
    ...(item.photo !== undefined ? { photo: item.photo } : {}),
  };
}

function toItemPayload({ key: _key, price, ...row }: VisitItemRowValue): ItemPayload {
  const trimmed = price.trim();
  return { ...row, name: row.name.trim(), price: trimmed === "" ? null : trimmed };
}

export function VisitForm({
  initial = {},
  initialItems = [],
  placeName,
  draftKey,
  onSubmit,
  onDirtyChange,
  onRemoveSavedItem,
}: Props) {
  const { t } = useTranslation();
  const ids = useId();
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const { preview, setPreviewFromFile, clearPreview } = useImagePreview(initial.photo ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [editingDate, setEditingDate] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [removedRow, setRemovedRow] = useState<{ row: VisitItemRowValue; index: number } | null>(null);

  const form = useForm<VisitFormValues>({
    resolver: zodResolver(visitSchema),
    defaultValues: {
      visited_at: initial.visited_at ?? new Date().toISOString(),
      environment_rating: initial.environment_rating ?? null,
      service_rating: initial.service_rating ?? null,
      overall_rating: initial.overall_rating ?? null,
      would_return: initial.would_return ?? null,
      general_notes: initial.general_notes ?? "",
      items: initialItems.length > 0 ? initialItems.map(toRow) : [emptyItemRow()],
    },
  });

  const { handleSubmit, setError, setValue, getValues, control, formState: { errors, isSubmitting, isDirty } } = form;
  const draft = useFormDraft(draftKey ?? "", form, { enabled: Boolean(draftKey) });

  const items = useWatch({ control, name: "items" }) ?? [];
  const visitedAt = useWatch({ control, name: "visited_at" });
  const wouldReturn = useWatch({ control, name: "would_return" });
  const overall = useWatch({ control, name: "overall_rating" });
  const environment = useWatch({ control, name: "environment_rating" });
  const service = useWatch({ control, name: "service_rating" });
  const notes = useWatch({ control, name: "general_notes" });

  useEffect(() => {
    onDirtyChange?.(isDirty || photoFile !== null || removedPhoto);
  }, [isDirty, photoFile, removedPhoto, onDirtyChange]);

  const setField = <K extends Exclude<keyof VisitFormValues, "items">>(
    name: K,
    value: PathValue<VisitFormValues, K>,
  ) => setValue(name, value, { shouldDirty: true });

  const setItems = (next: VisitItemRowValue[]) => setValue("items", next, { shouldDirty: true });

  function updateRow(index: number, row: VisitItemRowValue) {
    setItems(getValues("items").map((current, i) => (i === index ? row : current)));
  }

  function addRow() {
    const row = emptyItemRow();
    setFocusKey(row.key);
    setItems([...getValues("items"), row]);
  }

  function insertRow(row: VisitItemRowValue, index: number) {
    const current = getValues("items");
    const at = Math.min(index, current.length);
    setItems([...current.slice(0, at), row, ...current.slice(at)]);
  }

  function removeRow(index: number) {
    const current = getValues("items");
    const row = current[index];
    setItems(current.filter((_, i) => i !== index));

    if (row.public_id && onRemoveSavedItem) {
      // Same key on restore would collide with nothing, but a fresh key keeps React state clean.
      const restoreRow = () => insertRow({ ...row, key: newRowKey() }, index);
      onRemoveSavedItem(toItemPayload(row), restoreRow).catch(() => {
        restoreRow();
        toast.error(t("visitForm.removeItemError"));
      });
      return;
    }
    setRemovedRow({ row, index });
  }

  function undoRemoveRow() {
    if (!removedRow) return;
    insertRow(removedRow.row, removedRow.index);
    setRemovedRow(null);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    const err = validateImageFile(file);
    if (err === "type") { toast.error(t("upload.invalidType")); e.target.value = ""; return; }
    if (err === "size") { toast.error(t("upload.tooLarge")); e.target.value = ""; return; }
    setPhotoFile(file);
    setRemovedPhoto(false);
    setPreviewFromFile(file);
  }

  const onFormSubmit = async ({ items: rows, ...visit }: VisitFormValues) => {
    try {
      await onSubmit(
        { ...visit, ...(photoFile ? { photo: photoFile } : removedPhoto ? { photo: "" } : {}) },
        rows.filter((row) => !isBlankRow(row)).map(toItemPayload),
      );
      draft.clear();
    } catch (error) {
      reportApiError({ setError, error, fallbackMessage: t("visitForm.saveError") });
    }
  };

  const visitedDate = visitedAt ? new Date(visitedAt) : null;
  const whenText =
    visitedDate && !Number.isNaN(visitedDate.getTime())
      ? isToday(visitedDate)
        ? t("visitForm.when", { time: format(visitedDate, "HH:mm") })
        : t("visitForm.whenDate", { date: format(visitedDate, "dd/MM/yyyy HH:mm") })
      : t("dateTimePicker.placeholder");
  const hiddenError = Boolean(errors.general_notes || errors.environment_rating || errors.service_rating);

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-5" noValidate>
        {placeName && <PageHeader title={t("visitForm.newTitleFor", { place: placeName })} className="mb-0" />}

        {draft.pending && (
          <DraftBanner savedAt={draft.pending.savedAt} onContinue={draft.restore} onDiscard={draft.discard} />
        )}

        <section aria-labelledby={`${ids}-items`} className="flex flex-col gap-2">
          <h2 id={`${ids}-items`} className="text-base font-semibold text-text">{t("visitForm.whatDidYouHave")}</h2>
          {items.map((row, index) => (
            <VisitItemRow
              key={row.key}
              index={index}
              value={row}
              autoFocus={row.key === focusKey}
              nameError={(() => {
                const message = errors.items?.[index]?.name?.message;
                return message ? t(message) : undefined;
              })()}
              onChange={(next) => updateRow(index, next)}
              onRemove={() => removeRow(index)}
            />
          ))}
          {removedRow && (
            <div role="status" className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 text-sm text-muted">
              <span>{t("visitItem.removed")}</span>
              <Button type="button" variant="ghost" className="min-h-11" onClick={undoRemoveRow}>
                {t("undo.action")}
              </Button>
            </div>
          )}
          <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={addRow}>
            {t("visitForm.addAnother")}
          </Button>
        </section>

        <YesNoChoice
          label={t("visitForm.wouldReturn")}
          value={wouldReturn ?? null}
          onChange={(v) => setField("would_return", v)}
        />

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-text" aria-hidden="true">{t("visitForm.overallRating")}</p>
          <RatingLevel
            label={t("visitForm.overallRating")}
            name="overall_rating"
            value={overall ?? null}
            onChange={(v) => setField("overall_rating", v)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={editingDate}
            onClick={() => setEditingDate((open) => !open)}
            className="min-h-11 w-fit rounded-md px-1 text-left text-sm text-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {whenText}
          </button>
          {editingDate && (
            <DateTimePicker
              label={t("visitForm.visitedAt")}
              value={visitedAt}
              onChange={(v) => setField("visited_at", v)}
              error={errors.visited_at?.message}
            />
          )}
        </div>

        <MoreDetails id="visit-form" forceOpen={hiddenError}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-notes`}>{t("visitForm.generalNotes")}</Label>
            <Textarea
              id={`${ids}-notes`}
              maxLength={5000}
              placeholder={t("visitForm.notesPlaceholder")}
              value={notes ?? ""}
              onChange={(e) => setField("general_notes", e.target.value)}
            />
            <CharacterCount value={notes} max={5000} />
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-text">{t("visitForm.sections.photo")}</p>
            <input
              ref={fileRef}
              type="file"
              accept={ALLOWED_IMAGE_ACCEPT}
              className="hidden"
              data-testid="visit-photo-input"
              onChange={handleFile}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative flex aspect-[4/3] max-h-64 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-secondary/50 text-muted hover:bg-secondary"
            >
              {preview ? (
                <ImageWithSpinner
                  src={preview}
                  alt={t("visitForm.visitPhotoAlt")}
                  className="h-full w-full object-cover"
                  spinnerClassName="rounded-none"
                />
              ) : (
                <span className="flex flex-col items-center gap-1">
                  <ImageIcon className="h-8 w-8" aria-hidden="true" />
                  <span className="text-sm">{t("placeForm.uploadPhoto")}</span>
                </span>
              )}
            </button>
            {preview && (
              <button
                type="button"
                onClick={() => {
                  setPhotoFile(null);
                  setRemovedPhoto(true);
                  clearPreview();
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
              >
                {t("placeForm.removePhoto")}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-text">{t("visitForm.detailRating")}</p>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-text" aria-hidden="true">{t("visitForm.environmentRating")}</p>
              <RatingLevel
                label={t("visitForm.environmentRating")}
                name="environment_rating"
                value={environment ?? null}
                onChange={(v) => setField("environment_rating", v)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-text" aria-hidden="true">{t("visitForm.serviceRating")}</p>
              <RatingLevel
                label={t("visitForm.serviceRating")}
                name="service_rating"
                value={service ?? null}
                onChange={(v) => setField("service_rating", v)}
              />
            </div>
          </div>
        </MoreDetails>

        {errors.root?.message && (
          <p role="alert" className="rounded-lg border border-border bg-surface p-3 text-sm text-text">
            {errors.root.message}
          </p>
        )}

        <div className="sticky bottom-20 z-10 -mx-1 bg-background/95 px-1 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <LoadingSpinner className="h-4 w-4" />}
            {t("visitForm.save")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
