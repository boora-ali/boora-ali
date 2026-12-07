import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useParams, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { visitsService } from "../services/visits.service";
import { visitItemsService } from "../services/visit-items.service";
import { VisitForm } from "../components/visits/VisitForm";
import { BackButton } from "../components/ui/BackButton";
import { PageHeader } from "../components/ui/PageHeader";
import type { Visit } from "../types/visit";
import { PageState } from "../components/ui/PageState";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { undoableDelete } from "../utils/undoable-delete";
type LocationState = { visit?: Visit; placePublicId?: string };

const isNotFound = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 404;

/** An item deleted meanwhile (e.g. in another tab) is already gone: a 404 is not a failure. */
const ignoreNotFound = (error: unknown) => {
  if (!isNotFound(error)) throw error;
};

export default function EditVisitPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t } = useTranslation();
  const state = (useLocation().state ?? {}) as LocationState;
  const [visit, setVisit] = useState<Visit | null>(
    state.visit?.items !== undefined ? state.visit : null
  );
  const [loading, setLoading] = useState(!visit);
  const [loadError, setLoadError] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    let cancelled = false;

    async function loadVisit() {
      if (state.visit?.items !== undefined) {
        setVisit(state.visit);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError("");

      try {
        const loaded = await visitsService.get(id!);
        if (!cancelled) {
          setVisit(loaded);
        }
      } catch {
        if (!cancelled) {
          setLoadError(t("visitForm.loadError"));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadVisit();

    return () => {
      cancelled = true;
    };
  }, [id, state.visit, t]);

  return (
    <div className="mx-auto max-w-[640px] space-y-4 px-4 py-6">
      <BackButton fallbackTo={state.placePublicId ? `/places/${state.placePublicId}` : "/places"} />
      <PageState loading={loading} error={loadError}>
        <div className="space-y-4">
          <PageHeader title={t("visitForm.editTitle")} />
          <VisitForm
            key={visit?.public_id}
            initial={visit ?? undefined}
            initialItems={visit?.items ?? []}
            draftKey={visit ? `visit:edit:${visit.public_id}` : undefined}
            onDirtyChange={setIsDirty}
            onRemoveSavedItem={async (item, restoreRow) => {
              const itemId = item.public_id!;
              try {
                await undoableDelete({
                  remove: () => visitItemsService.remove(itemId),
                  restore: () => visitItemsService.restore(itemId),
                  message: t("undo.itemDeleted"),
                  undoLabel: t("undo.action"),
                  onRestored: restoreRow,
                });
              } catch (error) {
                ignoreNotFound(error);
              }
            }}
            onSubmit={async (visitData, items) => {
              await Promise.all([
                visitsService.update(id!, visitData),
                ...items.map(({ public_id, ...item }) => public_id
                  ? visitItemsService.update(public_id, item).catch(ignoreNotFound)
                  : visitItemsService.create(id!, item)),
              ]);
              nav(state.placePublicId ? `/places/${state.placePublicId}` : "/places", { replace: true });
            }}
          />
        </div>
      </PageState>
    </div>
  );
}
