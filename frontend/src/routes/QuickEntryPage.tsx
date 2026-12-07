import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { DraftBanner } from "../components/ui/DraftBanner";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { RatingLevel } from "../components/ui/RatingLevel";
import { YesNoChoice } from "../components/ui/YesNoChoice";
import { PlacePicker } from "../components/visits/PlacePicker";
import { VisitItemsField } from "../components/visits/VisitItemsField";
import { useFormDraft } from "../hooks/useFormDraft";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { placesService } from "../services/places.service";
import { quickEntryService } from "../services/quick-entry.service";
import { reportApiError } from "../utils/form-api-error";
import { emptyItemRow, isBlankRow, toItemPayload, type VisitItemRowValue } from "../schemas/visit";
import { quickEntrySchema, type PickedPlace, type QuickEntryValues } from "../schemas/quick-entry";

/** `placesService.get` rejects with `{ isNotFound: true }` on 404. */
const isPlaceNotFound = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { isNotFound?: boolean }).isNotFound === true;

/** "Anotar agora": where you are + what you had + would return + overall, saved atomically. */
export default function QuickEntryPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const placeParam = params.get("place");
  const [placeGone, setPlaceGone] = useState(false);
  const [saved, setSaved] = useState(false);

  const form = useForm<QuickEntryValues>({
    resolver: zodResolver(quickEntrySchema),
    defaultValues: { place: null, would_return: null, overall_rating: null, items: [emptyItemRow()] },
  });
  const { handleSubmit, setValue, getValues, setError, control, formState: { errors, isSubmitting, isDirty } } = form;
  const draft = useFormDraft("anotar", form);
  useUnsavedChangesWarning(isDirty && !saved);

  const place = useWatch({ control, name: "place" });
  const items = useWatch({ control, name: "items" }) ?? [];
  const wouldReturn = useWatch({ control, name: "would_return" });
  const overall = useWatch({ control, name: "overall_rating" });

  function setPlace(next: PickedPlace | null) {
    // Once "where are you?" was flagged, picking a place clears the message right away.
    setValue("place", next, { shouldDirty: true, shouldValidate: next !== null && Boolean(errors.place) });
  }

  function forgetGonePlace() {
    setPlace(null);
    setPlaceGone(true);
  }

  // Coming from a place page: preselect the real diary place (never a made-up name).
  useEffect(() => {
    if (!placeParam) return;
    let cancelled = false;
    placesService
      .get(placeParam)
      .then((loaded) => {
        if (cancelled || getValues("place")) return;
        setValue("place", { public_id: loaded.public_id, name: loaded.name });
      })
      .catch((error) => { if (!cancelled && isPlaceNotFound(error)) setPlaceGone(true); });
    return () => { cancelled = true; };
  }, [placeParam, getValues, setValue]);

  /** A draft may point to a place deleted meanwhile: check it before trusting it. */
  async function continueDraft() {
    draft.restore();
    const restored = getValues("place");
    if (!restored?.public_id) return;
    try {
      await placesService.get(restored.public_id);
    } catch (error) {
      if (isPlaceNotFound(error) && getValues("place")?.public_id === restored.public_id) forgetGonePlace();
    }
  }

  const onSubmit = async ({ place: picked, items: rows, would_return, overall_rating }: QuickEntryValues) => {
    if (!picked) return;
    try {
      const created = await quickEntryService.create({
        place: picked.public_id ? { public_id: picked.public_id } : { name: picked.name.trim() },
        would_return,
        overall_rating,
        items: rows.filter((row) => !isBlankRow(row)).map(toItemPayload),
      });
      draft.clear();
      setSaved(true);
      toast.success(t("quickEntry.saved"));
      nav(`/places/${created.place_public_id}`, { replace: true });
    } catch (error) {
      if (picked.public_id && axios.isAxiosError(error) && error.response?.status === 404) {
        forgetGonePlace();
        return;
      }
      reportApiError({ setError, error, fallbackMessage: t("visitForm.saveError") });
    }
  };

  const placeError = errors.place?.message;

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo="/places" />
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
        <PageHeader title={t("quickEntry.title")} className="mb-0" />

        {draft.pending && (
          <DraftBanner
            savedAt={draft.pending.savedAt}
            onContinue={() => void continueDraft()}
            onDiscard={draft.discard}
          />
        )}

        <div className="flex flex-col gap-1.5">
          <PlacePicker
            label={t("quickEntry.where")}
            value={place ?? null}
            onChange={(next) => {
              setPlace(next);
              if (next) setPlaceGone(false);
            }}
            error={placeError ? t(placeError) : undefined}
          />
          {placeGone && (
            <p role="status" className="text-sm text-text">{t("quickEntry.placeGone")}</p>
          )}
        </div>

        <VisitItemsField
          items={items}
          getItems={() => getValues("items")}
          setItems={(next: VisitItemRowValue[]) => setValue("items", next, { shouldDirty: true })}
          nameErrorAt={(index) => errors.items?.[index]?.name?.message}
          allowPhoto={false}
        />

        <YesNoChoice
          label={t("visitForm.wouldReturn")}
          value={wouldReturn ?? null}
          onChange={(v) => setValue("would_return", v, { shouldDirty: true })}
        />

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-text" aria-hidden="true">{t("visitForm.overallRating")}</p>
          <RatingLevel
            label={t("visitForm.overallRating")}
            name="overall_rating"
            value={overall ?? null}
            onChange={(v) => setValue("overall_rating", v, { shouldDirty: true })}
          />
        </div>

        {errors.root?.message && (
          <p role="alert" className="rounded-lg border border-border bg-surface p-3 text-sm text-text">
            {errors.root.message}
          </p>
        )}

        <div className="sticky bottom-20 z-10 -mx-1 bg-background/95 px-1 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <LoadingSpinner className="h-4 w-4" />}
            {t("common.save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
