import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoreDetails } from "../ui/MoreDetails";
import { RatingLevel } from "../ui/RatingLevel";
import { YesNoChoice } from "../ui/YesNoChoice";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { useImagePreview } from "../../hooks/useImagePreview";
import { validateImageFile, ALLOWED_IMAGE_ACCEPT } from "../../utils/url";
import { VISIT_ITEM_TYPES, type VisitItemRowValue } from "../../schemas/visit";

export type VisitItemRowProps = {
  value: VisitItemRowValue;
  onChange: (next: VisitItemRowValue) => void;
  onRemove: () => void;
  /** 0-based position; used for accessible names ("Item 1") and test ids. */
  index: number;
  /** Already-translated validation message for the name. */
  nameError?: string;
  /** Focuses the name input on mount (newly added row). */
  autoFocus?: boolean;
  /** Hides the photo picker (quick entry: photos come later, from the full form). */
  allowPhoto?: boolean;
};

/** One inline item: name + price visible; the rest under a per-row "Details" disclosure. */
export function VisitItemRow({ value, onChange, onRemove, index, nameError, autoFocus = false, allowPhoto = true }: VisitItemRowProps) {
  const { t } = useTranslation();
  const n = index + 1;
  const ids = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const existingPhoto = typeof value.photo === "string" && value.photo !== "" ? value.photo : null;
  const { preview, setPreview, setPreviewFromFile } = useImagePreview(existingPhoto);

  useEffect(() => {
    if (autoFocus) nameRef.current?.focus();
    // Only on mount: a re-render must not steal focus back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (value.photo instanceof File) setPreviewFromFile(value.photo);
    else setPreview(existingPhoto);
  }, [value.photo, existingPhoto, setPreview, setPreviewFromFile]);

  const set = (patch: Partial<VisitItemRowValue>) => onChange({ ...value, ...patch });

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    const err = validateImageFile(file);
    if (err === "type") { toast.error(t("upload.invalidType")); e.target.value = ""; return; }
    if (err === "size") { toast.error(t("upload.tooLarge")); e.target.value = ""; return; }
    set({ photo: file });
  }

  function removePhoto() {
    // "" tells the API to drop a saved photo; a never-saved row just forgets the file.
    set({ photo: value.public_id ? "" : undefined });
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Input
            ref={nameRef}
            aria-label={t("visitItem.name", { n })}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? `${ids}-name-error` : undefined}
            maxLength={200}
            placeholder={t("visitItemForm.namePlaceholder")}
            value={value.name}
            onChange={(e) => set({ name: e.target.value })}
          />
          {nameError && (
            <p id={`${ids}-name-error`} className="text-xs text-destructive">{nameError}</p>
          )}
        </div>
        <InputGroup className="w-32 shrink-0">
          <InputGroupAddon>
            <InputGroupText>R$</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput
            aria-label={t("visitItem.price", { n })}
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            value={value.price}
            onChange={(e) => set({ price: e.target.value })}
          />
        </InputGroup>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label={t("visitItem.remove", { n })}
          onClick={onRemove}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <MoreDetails id={`visit-item-row-${value.key}`} label={t("visitItem.details")} remember={false}>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${ids}-type`}>{t("visitItemForm.type")}</Label>
          <Select value={value.type} onValueChange={(type) => set({ type: type as VisitItemRowValue["type"] })}>
            <SelectTrigger id={`${ids}-type`} className="min-h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VISIT_ITEM_TYPES.map((type) => (
                <SelectItem key={type} value={type}>{t(`itemType.${type}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-text" aria-hidden="true">{t("visitItemForm.rating")}</p>
          <RatingLevel
            label={t("visitItemForm.rating")}
            name={`${ids}-rating`}
            value={value.rating}
            onChange={(rating) => set({ rating })}
          />
        </div>

        <YesNoChoice
          label={t("visitItem.wouldOrderAgain")}
          value={value.would_order_again}
          onChange={(would_order_again) => set({ would_order_again })}
        />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${ids}-notes`}>{t("visitItemForm.notes")}</Label>
          <Textarea
            id={`${ids}-notes`}
            maxLength={5000}
            placeholder={t("visitItemForm.notesPlaceholder")}
            value={value.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </div>

        {allowPhoto && (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-text">{t("visitItemForm.photo")}</p>
            <input
              ref={fileRef}
              type="file"
              accept={ALLOWED_IMAGE_ACCEPT}
              className="hidden"
              data-testid={`item-photo-input-${index}`}
              onChange={handleFile}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-secondary/50 text-muted hover:bg-secondary"
            >
              {preview ? (
                <ImageWithSpinner
                  src={preview}
                  alt={value.name || t("visitItemForm.itemPhotoAlt")}
                  className="h-full w-full object-cover"
                  spinnerClassName="rounded-none"
                />
              ) : (
                <span className="flex flex-col items-center gap-1">
                  <ImageIcon className="h-6 w-6" aria-hidden="true" />
                  <span className="text-sm">{t("placeForm.uploadPhoto")}</span>
                </span>
              )}
            </button>
            {preview && (
              <button
                type="button"
                onClick={removePhoto}
                className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
              >
                {t("placeForm.removePhoto")}
              </button>
            )}
          </div>
        )}
      </MoreDetails>
    </div>
  );
}
