import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { placesService } from "../services/places.service";
import type { Place } from "../types/place";
import { PlaceForm } from "../components/places/PlaceForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { notifyPlacesChanged } from "../utils/places-state";
import { PageState } from "../components/ui/PageState";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";

export default function EditPlacePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const [place, setPlace] = useState<Place | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    placesService.get(id!).then((loadedPlace) => setPlace(loadedPlace));
  }, [id]);

  if (!place) {
    return (
      <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
        <PageState loading />
      </div>
    );
  }

  const coordsStatus = place.coords_status ?? null;

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo={`/places/${place.public_id}`} />
      <PageHeader title={t("editPlace.title")} />
      {(coordsStatus === "pending" || coordsStatus === "failed") && (
        <div className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text" role="status">
          <div className="font-medium">
            {coordsStatus === "failed" ? t("editPlace.coordsFailedTitle") : t("editPlace.coordsPendingTitle")}
          </div>
          <p className="mt-1 text-muted">
            {coordsStatus === "failed" ? t("editPlace.coordsFailed") : t("editPlace.coordsPending")}
          </p>
        </div>
      )}
      <PlaceForm
        key={place.public_id}
        initial={place}
        draftKey={`place:edit:${place.public_id}`}
        onDirtyChange={setIsDirty}
        onSubmit={async (d) => {
          const updatedPlace = await placesService.update(place.public_id, d);
          notifyPlacesChanged();
          nav(`/places/${updatedPlace.public_id}`);
        }}
      />
    </div>
  );
}
