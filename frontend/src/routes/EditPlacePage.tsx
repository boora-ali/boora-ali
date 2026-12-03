import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { placesService } from "../services/places.service";
import type { Place, PlaceCoordsStatus } from "../types/place";
import { PlaceForm } from "../components/places/PlaceForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { notifyPlacesChanged } from "../utils/places-state";
import { PageState } from "../components/ui/PageState";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";

const COORDS_POLL_INTERVAL_MS = 1000;

export default function EditPlacePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const [place, setPlace] = useState<Place | null>(null);
  const [coordsStatus, setCoordsStatus] = useState<PlaceCoordsStatus | null>(null);
  const [waitingForCoords, setWaitingForCoords] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    placesService.get(id!).then((loadedPlace) => setPlace(loadedPlace));
  }, [id]);

  useEffect(() => {
    if (!id || !waitingForCoords || place?.coords_status !== "pending") return;

    const interval = window.setInterval(() => {
        placesService.get(id).then((loadedPlace) => {
          setPlace(loadedPlace);
          setCoordsStatus(loadedPlace.coords_status ?? null);

        if (
          loadedPlace.coords_status === "resolved" ||
          loadedPlace.coords_status === "failed"
        ) {
          setWaitingForCoords(false);
          notifyPlacesChanged();
        }
      });
    }, COORDS_POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [id, nav, place?.coords_status, waitingForCoords]);

  if (!place) {
    return (
      <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
        <PageState loading />
      </div>
    );
  }

  const activeCoordsStatus = coordsStatus ?? place.coords_status ?? null;
  const backFallback = `/places/${place.public_id}`;

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo={backFallback} />
      <PageHeader title={t("editPlace.title")} />
      {(waitingForCoords || activeCoordsStatus === "pending" || activeCoordsStatus === "failed") && (
        <div
          className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text"
          role="status"
        >
          <div className="font-medium">
            {activeCoordsStatus === "failed"
              ? t("editPlace.coordsFailedTitle")
              : t("editPlace.coordsPendingTitle")}
          </div>
          <p className="mt-1 text-muted">
            {activeCoordsStatus === "failed"
              ? t("editPlace.coordsFailed")
              : t("editPlace.coordsPending")}
          </p>
        </div>
      )}
      <PlaceForm
        key={`${place.public_id}:${place.coords_status ?? ""}:${place.latitude ?? ""}:${place.longitude ?? ""}:${place.maps_url ?? ""}:${place.updated_at ?? ""}`}
        initial={place}
        onDirtyChange={setIsDirty}
        onSubmit={async (d) => {
          const updatedPlace = await placesService.update(place.public_id, d);
          setPlace(updatedPlace);
          setCoordsStatus(updatedPlace.coords_status ?? null);
          notifyPlacesChanged();

          if (updatedPlace.coords_status === "pending") {
            setWaitingForCoords(true);
            return;
          }

          nav(`/places/${updatedPlace.public_id}`);
        }}
        onResolveMapsUrl={async (d) => {
          const updatedPlace = await placesService.update(place.public_id, d);
          setPlace(updatedPlace);
          setCoordsStatus(updatedPlace.coords_status ?? null);
          notifyPlacesChanged();

          if (updatedPlace.coords_status === "pending") {
            setWaitingForCoords(true);
            return;
          }
          setWaitingForCoords(false);
        }}
      />
    </div>
  );
}
