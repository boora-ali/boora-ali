import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImageIcon, Pencil, Plus, X } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Visit } from "../../types/visit";
import type { VisitItem } from "../../types/visit-item";
import { DateTimePicker } from "../ui/DateTimePicker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { VisitItemForm } from "./VisitItemForm";
import { VISIT_ITEM_FORM_ID } from "./visit-item-form.constants";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { CharacterCount } from "../ui/CharacterCount";
import { FormSection } from "../ui/FormSection";
import { ResponsiveCardCarousel } from "../ui/ResponsiveCardCarousel";
import { useImagePreview } from "../../hooks/useImagePreview";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { reportApiError } from "../../utils/form-api-error";
import { validateImageFile, ALLOWED_IMAGE_ACCEPT } from "../../utils/url";
import { visitSchema, type VisitFormValues } from "../../schemas/visit";
import { RatingInput } from "../ui/RatingInput";
import { Label } from "@/components/ui/label";

type VisitPayload = Partial<Omit<Visit, "photo">> & { photo?: string | File };
type ItemPayload = Partial<Omit<VisitItem, "photo" | "price">> & { photo?: string | File; price?: number | string | null };

type Props = {
  initial?: Partial<Visit>;
  initialItems?: ItemPayload[];
  onSubmit: (visit: VisitPayload, items: ItemPayload[]) => Promise<void>;
  onDirtyChange?: (isDirty: boolean) => void;
};
function RatingDots({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 10 }).map((_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < value ? "bg-primary" : "bg-border"}`} />
      ))}
    </div>
  );
}

function VisitItemPhoto({ photo, alt, fallbackText }: { photo?: string | File; alt: string; fallbackText: string }) {
  const initialPhoto = typeof photo === "string" ? photo : null;
  const { preview, setPreview, setPreviewFromFile } = useImagePreview(initialPhoto);

  useEffect(() => {
    if (photo instanceof File) {
      setPreviewFromFile(photo);
      return;
    }

    setPreview(initialPhoto);
  }, [initialPhoto, photo, setPreview, setPreviewFromFile]);

  if (preview) {
    return (
      <ImageWithSpinner
        src={preview}
        alt={alt}
        className="h-24 w-full object-cover"
        spinnerClassName="rounded-none"
      />
    );
  }

  return (
    <div className="flex h-24 w-full items-center justify-center bg-muted/10 text-xs text-muted-foreground">
      {fallbackText}
    </div>
  );
}

export function VisitForm({ initial = {}, initialItems = [], onSubmit, onDirtyChange }: Props) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ItemPayload[]>(initialItems);
  const initialItemsRef = useRef(initialItems);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const { preview, setPreviewFromFile, clearPreview } = useImagePreview(initial.photo ?? null);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [itemDeleteIndex, setItemDeleteIndex] = useState<number | null>(null);
  const [draftKey, setDraftKey] = useState(0);

  const form = useForm<VisitFormValues>({
    resolver: zodResolver(visitSchema),
    defaultValues: {
      visited_at: initial.visited_at ?? new Date().toISOString(),
      environment_rating: Number(initial.environment_rating ?? 7),
      service_rating: Number(initial.service_rating ?? 7),
      overall_rating: Number(initial.overall_rating ?? 7),
      would_return: initial.would_return ?? true,
      general_notes: initial.general_notes ?? "",
    },
  });

  const { handleSubmit, setError, control, formState: { errors, isSubmitting, isDirty } } = form;

  useEffect(() => {
    onDirtyChange?.(isDirty || items !== initialItemsRef.current || photoFile !== null || removedPhoto);
  }, [isDirty, items, photoFile, removedPhoto, onDirtyChange]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) { setPhotoFile(null); setPreviewFromFile(null); return; }
    const err = validateImageFile(file);
    if (err === "type") { toast.error(t("upload.invalidType")); e.target.value = ""; return; }
    if (err === "size") { toast.error(t("upload.tooLarge")); e.target.value = ""; return; }
    setPhotoFile(file);
    setRemovedPhoto(false);
    setPreviewFromFile(file);
  }

  function handleRemoveItem() {
    if (itemDeleteIndex === null) return;
    const index = itemDeleteIndex;
    setItems((prev) => prev.filter((_, i) => i !== index));
    setItemDeleteIndex(null);
  }

  function openAdd() {
    setEditingIndex(null);
    setDraftKey((k) => k + 1);
    setModalOpen(true);
  }

  function openEdit(index: number) {
    setEditingIndex(index);
    setDraftKey((k) => k + 1);
    setModalOpen(true);
  }

  async function handleItemSave(data: ItemPayload) {
    setIsSavingItem(true);

    try {
      if (editingIndex !== null) {
        setItems((prev) => prev.map((item, i) => (i === editingIndex ? { ...item, ...data } : item)));
      } else {
        setItems((prev) => [...prev, data]);
      }
      setModalOpen(false);
    } catch (error) {
      reportApiError({
        error,
        fallbackMessage: t("visitForm.saveError"),
      });
    } finally {
      setIsSavingItem(false);
    }
  }

  const onFormSubmit = async (data: VisitFormValues) => {
    try {
      await onSubmit(
        { ...data, ...(photoFile ? { photo: photoFile } : removedPhoto ? { photo: "" } : {}) },
        items,
      );
    } catch (error) {
      reportApiError({
        setError,
        error,
        fallbackMessage: t("visitForm.saveError"),
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-4" noValidate>
        <FormSection title={t("visitForm.sections.when")}>
        <FormField
          control={control}
          name="visited_at"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("visitForm.visitedAt")}</FormLabel>
              <FormControl>
                <DateTimePicker value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        </FormSection>

        <FormSection title={t("visitForm.sections.experience")}>
        <FormField
          control={control}
          name="environment_rating"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("visitForm.environmentRating")}</FormLabel>
              <FormControl>
                <RatingInput value={field.value ?? 0} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="service_rating"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("visitForm.serviceRating")}</FormLabel>
              <FormControl>
                <RatingInput value={field.value ?? 0} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="overall_rating"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("visitForm.overallRating")}</FormLabel>
              <FormControl>
                <RatingInput value={field.value ?? 0} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Controller
          name="would_return"
          control={control}
          render={({ field }) => (
            <Label className="flex items-center gap-2 cursor-pointer">
              <Switch
                checked={!!field.value}
                onCheckedChange={field.onChange}
              />
              {t("visitForm.wouldReturn")}
            </Label>
          )}
        />
        </FormSection>

        <FormSection title={t("visitForm.sections.notes")}>
        <FormField
          control={control}
          name="general_notes"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Textarea maxLength={5000} placeholder={t("visitForm.notesPlaceholder")} {...field} />
              </FormControl>
              <CharacterCount value={field.value} max={5000} />
              <FormMessage />
            </FormItem>
          )}
        />
        </FormSection>

        <FormSection title={t("visitForm.sections.photo")}>
        <div className="flex flex-col gap-1.5">
          <input ref={fileRef} type="file" accept={ALLOWED_IMAGE_ACCEPT} className="hidden" onChange={handleFile} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative flex aspect-[4/3] max-h-64 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-secondary/50 text-muted hover:bg-secondary"
          >
            {preview ? (
              <>
                <ImageWithSpinner
                  src={preview}
                  alt={t("visitForm.visitPhotoAlt")}
                  className="h-full w-full object-cover"
                  spinnerClassName="rounded-none"
                />
                <div className="absolute inset-x-0 bottom-0 bg-surface/90 px-3 py-2 text-left">
                  <span className="text-sm font-medium text-text">{t("placeForm.changePhoto")}</span>
                </div>
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1">
                <ImageIcon className="h-8 w-8" aria-hidden="true" />
                <span className="text-sm">{t("placeForm.uploadPhoto")}</span>
              </div>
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
              className="w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
            >
              {t("placeForm.removePhoto")}
            </button>
          )}
        </div>
        </FormSection>

        <FormSection title={t("visitForm.sections.consumed")} description={t("visitForm.consumedDescription")}>
        <div className="flex flex-col gap-2">
          {items.length > 0 && (
            <ResponsiveCardCarousel
              ariaLabel={t("visitForm.consumedTitle")}
              items={items}
              getKey={(item, i) => item.public_id ?? `${item.name ?? "item"}-${i}`}
              mobilePageSize={4}
              desktopPageSize={5}
              mobileColumns={2}
              desktopColumns={5}
              renderItem={(item, i) => (
                <div className="overflow-hidden rounded-lg border border-border bg-card text-sm">
                  <div className="relative">
                    {item.photo ? (
                      <VisitItemPhoto photo={item.photo} alt={item.name ?? ""} fallbackText={t("visitCard.noPhoto")} />
                    ) : (
                      <div className="flex h-24 w-full items-center justify-center bg-muted/10 text-xs text-muted-foreground">
                        {t("visitCard.noPhoto")}
                      </div>
                    )}
                    <div className="absolute right-1 top-1 flex gap-1">
                      <Button type="button" variant="outline" size="icon" aria-label={t("common.edit")} onClick={() => openEdit(i)}
                        className="h-10 w-10 bg-surface/95">
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="outline" size="icon" aria-label={t("common.remove")} onClick={() => setItemDeleteIndex(i)}
                        className="h-10 w-10 bg-surface/95">
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-0.5 p-2">
                    <p className="truncate font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{t(`itemType.${item.type}`)}</p>
                    <RatingDots value={Number(item.rating ?? 0)} />
                  </div>
                </div>
              )}
            />
          )}
          <button
            type="button"
            onClick={openAdd}
            className="flex min-h-[110px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input bg-secondary/50 text-muted hover:bg-secondary"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm">{t("visitItemForm.addTitle")}</span>
          </button>
        </div>
        </FormSection>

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

      <Dialog open={modalOpen} onOpenChange={(o) => {
        if (!o) setModalOpen(false);
      }}>
        <DialogContent className="flex max-h-[calc(100svh-0.5rem)] flex-col gap-2 overflow-hidden p-3 sm:max-h-[calc(100vh-2rem)] sm:gap-3 sm:p-6">
          <DialogHeader className="shrink-0 pr-8">
            <DialogTitle>{editingIndex !== null ? t("visitItemForm.editTitle") : t("visitItemForm.addTitle")}</DialogTitle>
          </DialogHeader>
          <VisitItemForm
            key={draftKey}
            defaultValues={editingIndex !== null ? items[editingIndex] : undefined}
            onSave={handleItemSave}
            className="flex-1 overflow-y-auto overscroll-contain pr-1"
          />
          <DialogFooter className="shrink-0 pt-0">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={isSavingItem}>{t("common.cancel")}</Button>
            <Button type="submit" form={VISIT_ITEM_FORM_ID} disabled={isSavingItem}>{t("visitItemForm.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={itemDeleteIndex !== null}
        onOpenChange={(open) => {
          if (!open) setItemDeleteIndex(null);
        }}
        title={t("visitForm.removeItemTitle")}
        description={t("visitForm.removeItemDescription")}
        confirmLabel={t("common.remove")}
        destructive
        onConfirm={handleRemoveItem}
      />
    </Form>
  );
}
