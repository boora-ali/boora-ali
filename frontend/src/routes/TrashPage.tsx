import { startTransition, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { placesService, type Page } from "../services/places.service";
import type { Place } from "../types/place";
import { BackButton } from "../components/ui/BackButton";
import { Button } from "@/components/ui/button";
import { RotateCcw, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { OverflowMenu } from "../components/ui/OverflowMenu";
import { PageHeader } from "../components/ui/PageHeader";
import { notifyPlacesChanged } from "../utils/places-state";
import { PageState } from "../components/ui/PageState";

/** Mirrors backend TRASH_RETENTION_DAYS (places.tasks.purge). */
const TRASH_RETENTION_DAYS = 30;

function purgeDate(iso: string): string {
  const date = new Date(iso);
  date.setDate(date.getDate() + TRASH_RETENTION_DAYS);
  return date.toISOString();
}

function fmtDeletedAt(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale === "pt-BR" ? "pt-BR" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function TrashPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<Page<Place> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<Place | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const pageData = data ?? { count: 0, next: null, previous: null, results: [] };

  useEffect(() => {
    startTransition(() => { setLoading(true); });
    placesService
      .trash({ page })
      .then((d) => { setData(d); setError(""); })
      .catch(() => setError(t("trash.error")))
      .finally(() => setLoading(false));
  }, [page, t]);

  async function handleRestore(publicId: string) {
    setRestoring(publicId);
    setActionError("");
    try {
      await placesService.restore(publicId);
      notifyPlacesChanged();
      setData((prev) =>
        prev
          ? { ...prev, count: prev.count - 1, results: prev.results.filter((p) => p.public_id !== publicId) }
          : prev
      );
    } catch {
      setActionError(t("common.error"));
    } finally {
      setRestoring(null);
    }
  }

  async function handlePermanentDelete() {
    if (!permanentDeleteTarget) return;
    setDeleting(true);
    setActionError("");
    try {
      await placesService.permanentDelete(permanentDeleteTarget.public_id);
      notifyPlacesChanged();
      setData((prev) =>
        prev
          ? { ...prev, count: prev.count - 1, results: prev.results.filter((p) => p.public_id !== permanentDeleteTarget.public_id) }
          : prev
      );
      setPermanentDeleteTarget(null);
    } catch {
      setActionError(t("common.error"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <BackButton fallbackTo="/places" />

      <PageHeader title={t("trash.title")} description={t("trash.retention", { days: TRASH_RETENTION_DAYS })} />

      <PageState
        loading={loading}
        error={!loading ? error : ""}
        empty={!loading && !error && pageData.count === 0}
        emptyTitle={t("trash.empty.title")}
        emptyDescription={t("trash.empty.description")}
      >
        <ul className="space-y-3">
          {pageData.results.map((place) => (
            <li
              key={place.public_id}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-text">{place.name}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {place.categories?.map((category) => category.name).join(", ") || place.category}
                  {place.deleted_at && (
                    <> · {t("trash.purgeOn", { date: fmtDeletedAt(purgeDate(place.deleted_at), i18n.language) })}</>
                  )}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleRestore(place.public_id)}
                disabled={restoring === place.public_id}
              >
                <RotateCcw aria-hidden="true" />
                {restoring === place.public_id ? t("trash.restoring") : t("trash.restore")}
              </Button>
              <OverflowMenu
                label={t("trash.actionsFor", { name: place.name })}
                items={[
                  {
                    label: t("trash.permanentDelete"),
                    icon: Trash2,
                    destructive: true,
                    disabled: restoring === place.public_id,
                    onSelect: () => setPermanentDeleteTarget(place),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
        {actionError && <p role="alert" className="text-sm text-text">{actionError}</p>}
      </PageState>

      {data && (data.next || data.previous) && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <Button variant="outline" disabled={!data.previous} onClick={() => setPage((n) => n - 1)}>
            {t("places.previous")}
          </Button>
          <span className="text-muted text-sm">{t("places.page", { page })}</span>
          <Button variant="outline" disabled={!data.next} onClick={() => setPage((n) => n + 1)}>
            {t("places.next")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(permanentDeleteTarget)}
        onOpenChange={(o) => {
          if (!o) setPermanentDeleteTarget(null);
        }}
        title={t("trash.permanentDeleteTitle", { name: permanentDeleteTarget?.name ?? "" })}
        description={t("trash.permanentDeleteMessage")}
        confirmLabel={deleting ? t("trash.permanentDeleting") : t("trash.permanentDelete")}
        destructive
        pending={deleting}
        onConfirm={handlePermanentDelete}
      >
        {actionError && <p role="alert" className="text-sm text-text">{actionError}</p>}
      </ConfirmDialog>
    </div>
  );
}
