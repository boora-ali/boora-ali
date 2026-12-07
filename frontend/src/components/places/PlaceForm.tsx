import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Place, PlaceStatus } from "../../types/place";
import { PLACE_STATUSES } from "../../utils/constants";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocationPicker } from "../ui/LocationPicker";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { CharacterCount } from "../ui/CharacterCount";
import { FormSection } from "../ui/FormSection";
import { SearchableSelect } from "../ui/SearchableSelect";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { useImagePreview } from "../../hooks/useImagePreview";
import { reportApiError } from "../../utils/form-api-error";
import { ImageIcon, Link2, MapPin, Map } from "lucide-react";
import {
  ALLOWED_IMAGE_ACCEPT,
  extractGoogleMapsCoords,
  isGoogleMapsUrl,
  validateImageFile,
} from "../../utils/url";
import { geocodeAddress } from "../../services/geocoding.service";
import { placeSchema, type PlaceFormValues } from "../../schemas/place";
import { categoriesService } from "../../services/categories.service";
import type { Category } from "../../types/place";

type PlacePayload = Partial<Omit<Place, "cover_photo">> & { cover_photo?: string | File };
/** Above this many options, a searchable list replaces chips (spec: form-experience). */
const CHIP_LIMIT = 8;

type Props = {
  initial?: Partial<Place>;
  onSubmit: (data: PlacePayload) => Promise<void>;
  onResolveMapsUrl?: (data: PlacePayload) => Promise<void>;
  onDirtyChange?: (isDirty: boolean) => void;
};

export function PlaceForm({ initial = {}, onSubmit, onResolveMapsUrl, onDirtyChange }: Props) {
  const { t } = useTranslation();
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removedCover, setRemovedCover] = useState(false);
  const { preview, setPreview, setPreviewFromFile, clearPreview } = useImagePreview(initial.cover_photo ?? null);
  const [geocoding, setGeocoding] = useState(false);
  const [resolvingMapsUrl, setResolvingMapsUrl] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const lastGeocodedAddressRef = useRef<string>("");

  const form = useForm<PlaceFormValues>({
    resolver: zodResolver(placeSchema),
    defaultValues: {
      name: initial.name ?? "",
      category_ids: initial.categories?.map((category) => category.public_id) ?? [],
      address: initial.address ?? "",
      instagram_url: initial.instagram_url ?? "",
      maps_url: initial.maps_url ?? "",
      status: (initial.status ?? "want_to_visit") as PlaceStatus,
      notes: initial.notes ?? "",
      latitude: initial.latitude ?? undefined,
      longitude: initial.longitude ?? undefined,
    },
  });

  const { handleSubmit, setError, setValue, getValues, control, formState: { errors, isDirty, isSubmitting } } = form;

  useEffect(() => {
    onDirtyChange?.(isDirty || coverFile !== null || removedCover);
  }, [isDirty, coverFile, removedCover, onDirtyChange]);

  const mapsUrl = useWatch({ control, name: "maps_url" }) ?? "";
  const categoryIds = useWatch({ control, name: "category_ids" }) ?? [];
  const setCategoryIds = (ids: string[]) =>
    setValue("category_ids", ids, { shouldDirty: true, shouldValidate: true });
  const latitude = useWatch({ control, name: "latitude" });
  const longitude = useWatch({ control, name: "longitude" });
  const mapsUrlCoords = mapsUrl ? extractGoogleMapsCoords(mapsUrl) : null;
  const canResolveMapsUrl = Boolean(onResolveMapsUrl && mapsUrl && isGoogleMapsUrl(mapsUrl) && !mapsUrlCoords);

  useEffect(() => {
    categoriesService.listAll().then(setCategories).catch(() => setCategoriesError(true));
  }, []);

  const handleMapsUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setValue("maps_url", value, { shouldValidate: true });
    const coords = extractGoogleMapsCoords(value);
    if (coords) {
      setValue("latitude", coords.latitude);
      setValue("longitude", coords.longitude);
    } else if (isGoogleMapsUrl(value)) {
      setValue("latitude", null);
      setValue("longitude", null);
    }
  };

  const handleExtractCoords = useCallback(() => {
    if (!mapsUrl) return;
    const coords = extractGoogleMapsCoords(mapsUrl);
    if (coords) {
      setValue("latitude", coords.latitude);
      setValue("longitude", coords.longitude);
      return;
    }
    if (!isGoogleMapsUrl(mapsUrl)) {
      setError("maps_url", { message: t("placeForm.coordsNotFound") });
    }
  }, [mapsUrl, setValue, setError, t]);

  async function handleResolveMapsUrl() {
    if (!onResolveMapsUrl || !mapsUrl) return;
    await handleSubmit(async (formData) => {
      setResolvingMapsUrl(true);
      try {
        await onResolveMapsUrl({
          ...formData,
          ...(coverFile ? { cover_photo: coverFile } : {}),
        });
      } finally {
        setResolvingMapsUrl(false);
      }
    })();
  }

  async function handleAddressBlur() {
    const address = getValues("address")?.trim() ?? "";
    if (address.length < 5 || address === lastGeocodedAddressRef.current) return;
    geocodeAbortRef.current?.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;
    setGeocoding(true);
    const coords = await geocodeAddress(address, controller.signal);
    setGeocoding(false);
    if (!coords) return;
    lastGeocodedAddressRef.current = address;
    setValue("latitude", String(coords.lat));
    setValue("longitude", String(coords.lon));
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setCoverFile(null);
      setPreview(initial.cover_photo ?? null);
      return;
    }
    const err = validateImageFile(file);
    if (err === "type") { toast.error(t("upload.invalidType")); e.target.value = ""; return; }
    if (err === "size") { toast.error(t("upload.tooLarge")); e.target.value = ""; return; }
    setCoverFile(file);
    setPreviewFromFile(file);
  }

  const onFormSubmit = async (data: PlaceFormValues) => {
    try {
      await onSubmit({
        ...data,
        ...(coverFile ? { cover_photo: coverFile } : removedCover ? { cover_photo: "" } : {}),
      });
    } catch (error) {
      reportApiError({
        setError,
        error,
        fallbackMessage: t("placeForm.saveError"),
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-4" noValidate>
        <FormSection
          title={t("placeForm.sections.basic")}
          description={t("placeForm.sections.basicDescription")}
        >
          <FormField
            control={control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("placeForm.name")}</FormLabel>
                <FormControl>
                  <Input maxLength={200} placeholder={t("placeForm.namePlaceholder")} {...field} />
                </FormControl>
                <CharacterCount value={field.value} max={200} />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormItem>
            <Label htmlFor="place-category">
              {t("placeForm.category")} <span className="font-normal text-muted">{t("common.optional")}</span>
            </Label>
            {categories.length > CHIP_LIMIT ? (
              <SearchableSelect
                id="place-category"
                multiple
                label={t("placeForm.category")}
                placeholder={t("placeForm.categoryPlaceholder")}
                options={categories.map((category) => ({ value: category.public_id, label: category.name }))}
                value={categoryIds}
                onChange={setCategoryIds}
              />
            ) : (
              <div id="place-category" className="flex flex-wrap gap-2" role="group" aria-label={t("placeForm.category")}>
                {categories.map((category) => {
                  const selected = categoryIds.includes(category.public_id);
                  return (
                    <button
                      key={category.public_id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCategoryIds(
                        selected
                          ? categoryIds.filter((id) => id !== category.public_id)
                          : [...categoryIds, category.public_id],
                      )}
                      className={`rounded-full border px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring ${
                        selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-text hover:bg-secondary"
                      }`}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </div>
            )}
            {categoriesError && <p role="alert" className="text-sm text-destructive">{t("common.error")}</p>}
          </FormItem>
          <FormField
            control={control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("placeForm.status")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PLACE_STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {t(`status.${s.value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="instagram_url"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("placeForm.instagram")} <span className="font-normal text-muted">{t("common.optional")}</span></FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupAddon>
                      <Link2 size={16} className="text-muted-foreground" aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput maxLength={200} placeholder={t("placeForm.instagramPlaceholder")} {...field} />
                  </InputGroup>
                </FormControl>
                <CharacterCount value={field.value} max={200} />
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <FormSection
          title={t("placeForm.sections.location")}
          description={t("placeForm.sections.locationDescription")}
        >
        <FormField
          control={control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("placeForm.address")}</FormLabel>
              <FormControl>
                <InputGroup>
                  <InputGroupAddon>
                    <MapPin size={16} className="text-muted-foreground" aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput maxLength={300} placeholder={t("placeForm.addressPlaceholder")} {...field} onBlur={handleAddressBlur} />
                </InputGroup>
              </FormControl>
              <CharacterCount value={field.value} max={300} />
              {geocoding
                ? <p className="text-xs text-muted-foreground">{t("placeForm.geocoding")}</p>
                : <FormMessage />
              }
            </FormItem>
          )}
        />

        <div className="flex flex-col gap-1.5">
          <Label>{t("placeForm.maps")}</Label>
          <div className="flex gap-2">
            <InputGroup className="flex-1">
              <InputGroupAddon>
                <Map size={16} className="text-muted-foreground" aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                value={mapsUrl}
                onChange={handleMapsUrlChange}
                maxLength={2000}
              />
            </InputGroup>
            <button
              type="button"
              title={canResolveMapsUrl ? t("placeForm.saveAndResolveMapsUrl") : t("placeForm.extractCoords")}
              onClick={canResolveMapsUrl ? () => void handleResolveMapsUrl() : handleExtractCoords}
              disabled={!mapsUrl || resolvingMapsUrl}
              aria-label={canResolveMapsUrl ? t("placeForm.saveAndResolveMapsUrl") : t("placeForm.extractCoords")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-input bg-surface text-muted-foreground hover:text-text disabled:opacity-50"
            >
              {resolvingMapsUrl ? (
                <LoadingSpinner className="h-4 w-4" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
              )}
            </button>
          </div>
          <CharacterCount value={mapsUrl} max={2000} />
          {errors.maps_url && <p className="text-xs text-destructive mt-1">{errors.maps_url.message}</p>}
          {canResolveMapsUrl && <p className="text-xs text-muted-foreground">{t("placeForm.saveAndResolveMapsUrlHint")}</p>}
        </div>

        <LocationPicker
          label={t("placeForm.location")}
          hint={t("placeForm.locationHint")}
          clearLabel={t("placeForm.clearLocation")}
          useCurrentLocationLabel={t("placeForm.useCurrentLocation")}
          locatingLabel={t("placeForm.locating")}
          geolocationUnavailableMessage={t("placeForm.geolocationUnavailable")}
          geolocationDeniedMessage={t("placeForm.geolocationDenied")}
          geolocationErrorMessage={t("placeForm.geolocationError")}
          zoomInLabel={t("placeForm.zoomIn")}
          zoomOutLabel={t("placeForm.zoomOut")}
          latitude={latitude}
          longitude={longitude}
          onChange={({ latitude: lat, longitude: lng }) => {
            setValue("latitude", lat);
            setValue("longitude", lng);
          }}
          onUseLocation={() => setValue("maps_url", "")}
        />
        </FormSection>

        <FormSection
          title={t("placeForm.sections.notes")}
          description={t("placeForm.sections.notesDescription")}
        >
        <FormField
          control={control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("placeForm.notes")}</FormLabel>
              <FormControl>
                <Textarea maxLength={5000} placeholder={t("placeForm.notesPlaceholder")} {...field} />
              </FormControl>
              <CharacterCount value={field.value} max={5000} />
              <FormMessage />
            </FormItem>
          )}
        />
        </FormSection>

        <FormSection
          title={t("placeForm.sections.photo")}
          description={t("placeForm.sections.photoDescription")}
        >
        <div className="flex flex-col gap-1.5">
          <Label>{t("placeForm.coverPhoto")}</Label>
          <input ref={fileRef} type="file" accept={ALLOWED_IMAGE_ACCEPT} className="hidden" onChange={handleFile} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative flex aspect-[4/3] max-h-64 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-secondary/50 hover:bg-secondary"
          >
            {preview ? (
              <>
                <ImageWithSpinner
                  src={preview}
                  alt={t("placeForm.coverPreviewAlt")}
                  className="h-full w-full object-cover"
                  spinnerClassName="rounded-none"
                />
                <div className="absolute inset-x-0 bottom-0 bg-surface/90 px-3 py-2 text-left">
                  <span className="text-sm font-medium text-text">{t("placeForm.changePhoto")}</span>
                </div>
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                <ImageIcon className="h-8 w-8 text-muted" aria-hidden="true" />
                <span className="text-sm text-muted">{t("placeForm.uploadPhoto")}</span>
              </div>
            )}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => { setCoverFile(null); setRemovedCover(true); clearPreview(); }}
              className="w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
            >
              {t("placeForm.removePhoto")}
            </button>
          )}
        </div>
        </FormSection>

        {errors.root?.message && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-sm text-text">
            {errors.root.message}
          </p>
        )}

        <div className="sticky bottom-20 z-10 -mx-1 bg-background/95 px-1 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <LoadingSpinner className="h-4 w-4" />}
            {t("placeForm.save")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
