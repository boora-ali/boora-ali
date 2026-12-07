import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { quickEntryService } from "../services/quick-entry.service";
import { placesService } from "../services/places.service";
import { visitsService } from "../services/visits.service";
import { visitItemsService } from "../services/visit-items.service";
import { VisitForm } from "../components/visits/VisitForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";

type PhotoUpload = () => Promise<unknown>;

export default function NewVisitPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  const [place, setPlace] = useState<{ id: string; name: string | null } | null>(null);
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    let cancelled = false;
    placesService
      .get(id!)
      .then((loaded) => { if (!cancelled) setPlace({ id: id!, name: loaded.name }); })
      .catch(() => { if (!cancelled) setPlace({ id: id!, name: null }); });
    return () => { cancelled = true; };
  }, [id]);

  const placeName = place?.id === id ? place?.name ?? undefined : undefined;
  const placeFailed = place !== null && place.id === id && place.name === null;

  /** Data is already saved; a failed photo only warns and offers a retry. */
  async function uploadPhotos(uploads: PhotoUpload[]) {
    const results = await Promise.allSettled(uploads.map((upload) => upload()));
    const failed = uploads.filter((_, i) => results[i].status === "rejected");
    if (failed.length === 0) return;
    toast.error(t("visitForm.photoNotSent"), {
      action: { label: t("common.tryAgain"), onClick: () => void uploadPhotos(failed) },
    });
  }

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo={`/places/${id}`} />
      {placeFailed && <PageHeader title={t("visitForm.newTitle")} />}
      <VisitForm
        placeName={placeName}
        draftKey={`visit:new:${id}`}
        onDirtyChange={setIsDirty}
        onSubmit={async ({ photo, ...visit }, items) => {
          const created = await quickEntryService.create({
            place: { public_id: id! },
            ...visit,
            items: items.map(({ name, price, type, rating, notes, would_order_again }) => ({
              name, price, type, rating, notes, would_order_again,
            })),
          });

          const uploads: PhotoUpload[] = [];
          if (photo instanceof File) {
            uploads.push(() => visitsService.update(created.visit_public_id, { photo }));
          }
          items.forEach((item, i) => {
            const itemId = created.item_public_ids[i];
            const itemPhoto = item.photo;
            if (itemId && itemPhoto instanceof File) {
              uploads.push(() => visitItemsService.update(itemId, { photo: itemPhoto }));
            }
          });

          setIsDirty(false);
          nav(`/places/${created.place_public_id}`, { replace: true });
          if (uploads.length > 0) void uploadPhotos(uploads);
        }}
      />
    </div>
  );
}
