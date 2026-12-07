import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Place, PlaceStatus } from "../../types/place";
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
import { LocationPicker } from "../ui/LocationPicker";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { CharacterCount } from "../ui/CharacterCount";
import { SearchableSelect } from "../ui/SearchableSelect";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { MoreDetails } from "../ui/MoreDetails";
import { DraftBanner } from "../ui/DraftBanner";
import { CHIP_BASE, CHIP_INACTIVE, CHIP_SELECTED_OUTLINE } from "../ui/chip-styles";
import { useImagePreview } from "../../hooks/useImagePreview";
import { useFormDraft } from "../../hooks/useFormDraft";
import { reportApiError } from "../../utils/form-api-error";
import { ImageIcon, Link2, MapPin } from "lucide-react";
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
const chip = (selected: boolean) =>
  `${CHIP_BASE} min-h-11 justify-center ${selected ? CHIP_SELECTED_OUTLINE : CHIP_INACTIVE}`;

type FindStatus = "found" | "notFound" | "onSave" | null;

type Props = {
  initial?: Partial<Place>;
  onSubmit: (data: PlacePayload) => Promise<void>;
  onDirtyChange?: (isDirty: boolean) => void;
  /** Enables autosaved drafts under `draft:<draftKey>` (e.g. "place:new", "place:edit:<id>"). */
  draftKey?: string;
};

export function PlaceForm({ initial = {}, onSubmit, onDirtyChange, draftKey }: Props) {
  const { t } = useTranslation();
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removedCover, setRemovedCover] = useState(false);
  const { preview, setPreview, setPreviewFromFile, clearPreview } = useImagePreview(initial.cover_photo ?? null);
  const [geocoding, setGeocoding] = useState(false);
  const [findStatus, setFindStatus] = useState<FindStatus>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const lastGeocodedAddressRef = useRef<string>(initial.address ?? "");

  const form = useForm<PlaceFormValues>({
    resolver: zodResolver(placeSchema),
    defaultValues: {
      name: initial.name ?? "",
      category_ids: initial.categories?.map((category) => category.public_id) ?? [],
      address: initial.address ?? "",
      instagram_url: initial.instagram_url ?? "",
      maps_url: initial.maps_url ?? "",
      where: initial.address || initial.maps_url || "",
      status: (initial.status ?? "want_to_visit") as PlaceStatus,
      notes: initial.notes ?? "",
      latitude: initial.latitude ?? undefined,
      longitude: initial.longitude ?? undefined,
    },
  });

  const { handleSubmit, setError, setValue, getValues, control, formState: { errors, isDirty, isSubmitting } } = form;
  const draft = useFormDraft(draftKey ?? "", form, { enabled: Boolean(draftKey) });

  useEffect(() => {
    onDirtyChange?.(isDirty || coverFile !== null || removedCover);
  }, [isDirty, coverFile, removedCover, onDirtyChange]);

  const status = useWatch({ control, name: "status" });
  const categoryIds = useWatch({ control, name: "category_ids" }) ?? [];
  const setCategoryIds = (ids: string[]) =>
    setValue("category_ids", ids, { shouldDirty: true, shouldValidate: true });
  const setStatus = (next: PlaceStatus) => setValue("status", next, { shouldDirty: true });
  const latitude = useWatch({ control, name: "latitude" });
  const longitude = useWatch({ control, name: "longitude" });
  const beenThere = status !== "want_to_visit";

  useEffect(() => {
    categoriesService.listAll().then(setCategories).catch(() => setCategoriesError(true));
  }, []);

  function setCoords(lat: string | null, lng: string | null) {
    setValue("latitude", lat, { shouldDirty: true });
    setValue("longitude", lng, { shouldDirty: true });
  }

  /** A full Maps link fills the pin now; a short one clears it so the backend resolves it on save. */
  function applyMapsLink(value: string): boolean {
    if (!isGoogleMapsUrl(value)) return false;
    const coords = extractGoogleMapsCoords(value);
    if (coords) setCoords(coords.latitude, coords.longitude);
    else setCoords(null, null);
    return Boolean(coords);
  }

  async function geocode(address: string): Promise<boolean> {
    geocodeAbortRef.current?.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;
    setGeocoding(true);
    const coords = await geocodeAddress(address, controller.signal);
    setGeocoding(false);
    if (!coords) return false;
    lastGeocodedAddressRef.current = address;
    setCoords(String(coords.lat), String(coords.lon));
    return true;
  }

  async function handleWhereBlur() {
    const value = getValues("where")?.trim() ?? "";
    if (isGoogleMapsUrl(value) || value.length < 5 || value === lastGeocodedAddressRef.current) return;
    await geocode(value);
  }

  /** "Buscar local": only resolves the location. Never saves the place. */
  async function handleFindLocation() {
    const value = getValues("where")?.trim() ?? "";
    if (!value) return;
    if (isGoogleMapsUrl(value)) {
      setFindStatus(applyMapsLink(value) ? "found" : "onSave");
      return;
    }
    setFindStatus((await geocode(value)) ? "found" : "notFound");
  }

  function onStatusKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = beenThere ? "want_to_visit" : "visited";
    setStatus(next);
    const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[next === "want_to_visit" ? 0 : 1]?.focus();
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
    const { where, ...rest } = data;
    const value = where?.trim() ?? "";
    const location = isGoogleMapsUrl(value)
      ? { address: "", maps_url: value }
      : // An address keeps an existing Maps link only if the place already had an address.
        { address: value, maps_url: value && initial.address ? (rest.maps_url ?? "") : "" };
    try {
      await onSubmit({
        ...rest,
        ...location,
        ...(coverFile ? { cover_photo: coverFile } : removedCover ? { cover_photo: "" } : {}),
      });
      draft.clear();
    } catch (error) {
      reportApiError({
        setError,
        error,
        fallbackMessage: t("placeForm.saveError"),
      });
    }
  };

  const locationError = errors.address?.message ?? errors.maps_url?.message;
  const hiddenError = Boolean(errors.instagram_url || errors.notes || errors.category_ids);

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-4" noValidate>
        {draft.pending && (
          <DraftBanner savedAt={draft.pending.savedAt} onContinue={draft.restore} onDiscard={draft.discard} />
        )}

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5">
          <FormField
            control={control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("placeForm.name")} <span className="font-normal text-muted">{t("form.required")}</span>
                </FormLabel>
                <FormControl>
                  <Input maxLength={200} aria-required="true" placeholder={t("placeForm.namePlaceholder")} {...field} />
                </FormControl>
                <CharacterCount value={field.value} max={200} />
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex flex-col gap-2">
            <p id="place-been-there" className="text-sm font-medium text-text">{t("placeForm.beenThere")}</p>
            <div role="radiogroup" aria-labelledby="place-been-there" className="flex flex-wrap gap-2">
              <button
                type="button"
                role="radio"
                aria-checked={!beenThere}
                tabIndex={!beenThere ? 0 : -1}
                onClick={() => setStatus("want_to_visit")}
                onKeyDown={onStatusKeyDown}
                className={chip(!beenThere)}
              >
                {t("placeForm.wantToGo")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={beenThere}
                tabIndex={beenThere ? 0 : -1}
                // Keeps favorite / would_not_return: already "been there".
                onClick={() => { if (!beenThere) setStatus("visited"); }}
                onKeyDown={onStatusKeyDown}
                className={chip(beenThere)}
              >
                {t("placeForm.beenAlready")}
              </button>
            </div>
          </div>

          <FormField
            control={control}
            name="where"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("placeForm.where")}</FormLabel>
                <div className="flex flex-wrap gap-2">
                  <InputGroup className="min-w-0 flex-1">
                    <InputGroupAddon>
                      <MapPin size={16} className="text-muted-foreground" aria-hidden="true" />
                    </InputGroupAddon>
                    <FormControl>
                      <InputGroupInput
                        maxLength={2000}
                        placeholder={t("placeForm.wherePlaceholder")}
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          setFindStatus(null);
                          applyMapsLink(e.target.value.trim());
                        }}
                        onBlur={() => {
                          field.onBlur();
                          void handleWhereBlur();
                        }}
                      />
                    </FormControl>
                  </InputGroup>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => void handleFindLocation()}
                    disabled={geocoding}
                  >
                    {geocoding && <LoadingSpinner className="h-4 w-4" />}
                    {t("placeForm.findLocation")}
                  </Button>
                </div>
                <p role="status" className="text-xs text-muted-foreground empty:hidden">
                  {geocoding
                    ? t("placeForm.geocoding")
                    : findStatus === "found"
                      ? t("placeForm.locationFound")
                      : findStatus === "notFound"
                        ? t("placeForm.locationNotFound")
                        : findStatus === "onSave"
                          ? t("placeForm.mapsLinkOnSave")
                          : ""}
                </p>
                <FormMessage />
                {locationError && <p className="text-xs text-destructive">{locationError}</p>}
              </FormItem>
            )}
          />

          <MoreDetails id="place-form" forceOpen={hiddenError}>
            <FormItem>
              {categories.length > CHIP_LIMIT ? (
                <>
                  <Label htmlFor="place-category">{t("placeForm.category")}</Label>
                  <SearchableSelect
                    id="place-category"
                    multiple
                    label={t("placeForm.category")}
                    placeholder={t("placeForm.categoryPlaceholder")}
                    options={categories.map((category) => ({ value: category.public_id, label: category.name }))}
                    value={categoryIds}
                    onChange={setCategoryIds}
                  />
                </>
              ) : (
                <>
                  <p id="place-category-label" className="text-sm font-medium text-text">{t("placeForm.category")}</p>
                  <div className="flex flex-wrap gap-2" role="group" aria-labelledby="place-category-label">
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
                          className={chip(selected)}
                        >
                          {category.name}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {categoriesError && <p role="alert" className="text-sm text-destructive">{t("common.error")}</p>}
            </FormItem>

            <div className="flex flex-col gap-2">
              <p id="place-markers" className="text-sm font-medium text-text">{t("placeForm.markers")}</p>
              <div role="group" aria-labelledby="place-markers" className="flex flex-wrap gap-2">
                {(["favorite", "would_not_return"] as const).map((marker) => {
                  const selected = status === marker;
                  return (
                    <button
                      key={marker}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setStatus(selected ? "visited" : marker)}
                      className={chip(selected)}
                    >
                      {t(`status.${marker}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              control={control}
              name="instagram_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("placeForm.instagram")}</FormLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <Link2 size={16} className="text-muted-foreground" aria-hidden="true" />
                    </InputGroupAddon>
                    <FormControl>
                      <InputGroupInput maxLength={200} placeholder={t("placeForm.instagramPlaceholder")} {...field} />
                    </FormControl>
                  </InputGroup>
                  <CharacterCount value={field.value} max={200} />
                  <FormMessage />
                </FormItem>
              )}
            />

            <MoreDetails id="place-form-map" label={t("placeForm.adjustOnMap")}>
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
                onChange={({ latitude: lat, longitude: lng }) => setCoords(lat, lng)}
                onUseLocation={() => {
                  if (isGoogleMapsUrl(getValues("where")?.trim() ?? "")) {
                    setValue("where", "", { shouldDirty: true });
                  }
                  setValue("maps_url", "", { shouldDirty: true });
                }}
              />
            </MoreDetails>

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

            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium text-text">{t("placeForm.coverPhoto")}</p>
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
                  className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
                >
                  {t("placeForm.removePhoto")}
                </button>
              )}
            </div>
          </MoreDetails>
        </div>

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
