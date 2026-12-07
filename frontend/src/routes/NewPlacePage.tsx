import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { placesService } from "../services/places.service";
import { PlaceForm } from "../components/places/PlaceForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { notifyPlacesChanged } from "../utils/places-state";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";

export default function NewPlacePage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);
  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo="/places" />
      <PageHeader title={t("newPlace.title")} />
      <PlaceForm
        draftKey="place:new"
        onDirtyChange={setIsDirty}
        onSubmit={async (d) => {
          const p = await placesService.create(d);
          notifyPlacesChanged();
          nav(`/places/${p.public_id}`, { replace: true });
        }}
      />
    </div>
  );
}
