import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { visitsService } from "../services/visits.service";
import { visitItemsService } from "../services/visit-items.service";
import { VisitForm } from "../components/visits/VisitForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";

export default function NewVisitPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo={`/places/${id}`} />
      <PageHeader title={t("visitForm.newTitle")} />
      <VisitForm
        onDirtyChange={setIsDirty}
        onSubmit={async (visit, items) => {
          const created = await visitsService.create(id!, visit);
          const itemResults = await Promise.allSettled(
            items.map((item) => visitItemsService.create(created.public_id, item)),
          );
          const failedItem = itemResults.find((result) => result.status === "rejected");
          if (failedItem?.status === "rejected") {
            await visitsService.remove(created.public_id).catch(() => {});
            throw failedItem.reason;
          }
          nav(`/places/${id}`, { replace: true });
        }}
      />
    </div>
  );
}
