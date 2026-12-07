import type { Visit } from "../../types/visit";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Check, ChevronDown, Pencil, Trash2 } from "lucide-react";
import { OverflowMenu } from "../ui/OverflowMenu";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { fmtDate, fmtPrice } from "../../utils/formatters";
import { ratingLabel } from "../../utils/rating-level";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { visitsService } from "../../services/visits.service";
import { ResponsiveCardCarousel } from "../ui/ResponsiveCardCarousel";
import { SectionLoading } from "../ui/SectionLoading";

type Props = {
  visit: Visit;
  onEdit?: () => void;
  onDelete?: () => Promise<void>;
};

export function VisitCard({ visit, onEdit, onDelete }: Props) {
  const { t } = useTranslation();
  const ratingRows = [
    ["overall", visit.overall_rating],
    ["environment", visit.environment_rating],
    ["service", visit.service_rating],
  ] as const;
  const [open, setOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [details, setDetails] = useState<Visit | null>(
    visit.items !== undefined ? visit : null
  );
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState("");
  const loadingDetails = fetching && !loadError;

  useEffect(() => {
    if (!open || details?.items !== undefined) {
      return;
    }

    let cancelled = false;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFetching(true);

    visitsService
      .get(visit.public_id)
      .then((loaded) => {
        if (!cancelled) {
          setDetails(loaded);
          setFetching(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(t("visitCard.loadError"));
          setFetching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [details, open, t, visit.public_id]);

  const visibleItems = details?.items ?? visit.items ?? [];

  async function handleDelete() {
    if (!onDelete || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDelete();
      setDeleteConfirmOpen(false);
    } catch {
      setDeleteError(t("visitCard.deleteError"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-text">{fmtDate(visit.visited_at)}</p>
          {visit.would_return && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted">
              <Check className="h-4 w-4" aria-hidden="true" />
              {t("visitCard.wouldReturn")}
            </span>
          )}
        </div>
        {(onEdit || onDelete) && (
          <OverflowMenu
            label={t("visitCard.actionsFor", { date: fmtDate(visit.visited_at) })}
            items={[
              ...(onEdit ? [{ label: t("visitCard.edit"), icon: Pencil, onSelect: onEdit }] : []),
              ...(onDelete
                ? [{ label: t("visitCard.delete"), icon: Trash2, destructive: true, onSelect: () => setDeleteConfirmOpen(true) }]
                : []),
            ]}
          />
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
        {ratingRows.map(([key, value]) => {
          const label = ratingLabel(t, value);
          return label ? <span key={key}>{t(`visitCard.${key}`)}: {label}</span> : null;
        })}
      </div>
      {visit.general_notes && (
        <p className="mt-2 text-sm text-muted">{visit.general_notes}</p>
      )}
      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown className={open ? "rotate-180" : undefined} aria-hidden="true" />
          {open ? t("visitCard.hideDetails") : t("visitCard.details")}
        </Button>
        {loadingDetails && (
          <SectionLoading
            message={t("common.loading")}
            className="text-xs text-muted"
            messageClassName="text-xs text-muted"
            spinnerClassName="h-3.5 w-3.5"
          />
        )}
      </div>
      {loadError && <p role="alert" className="mt-2 text-sm text-text">{loadError}</p>}
      {open && visibleItems.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <ResponsiveCardCarousel
            ariaLabel={t("visitCard.details")}
            items={visibleItems}
            getKey={(item) => item.public_id}
            mobilePageSize={4}
            desktopPageSize={5}
            mobileColumns={2}
            desktopColumns={5}
            renderItem={(it) => (
              <div className="overflow-hidden rounded-md border border-border bg-surface text-sm">
                <button
                  type="button"
                  className="w-full cursor-zoom-in"
                  onClick={() => it.photo && setLightboxSrc(it.photo)}
                  disabled={!it.photo}
                >
                  <ImageWithSpinner
                    src={it.photo || undefined}
                    alt={it.name}
                    wrapperClassName="h-24 w-full"
                    className="h-24 w-full object-cover"
                    spinnerClassName="rounded-none"
                    fallback={
                      <div className="flex h-24 w-full items-center justify-center bg-secondary text-xs text-muted">
                        {t("visitCard.noPhoto")}
                      </div>
                    }
                  />
                </button>
                <div className="space-y-0.5 p-2">
                  <p className="truncate font-medium">{it.name}</p>
                  <p className="text-xs text-muted">{t(`itemType.${it.type}`)}</p>
                  <p className="text-xs text-muted">{[ratingLabel(t, it.rating), fmtPrice(it.price)].filter(Boolean).join(" · ")}</p>
                  {it.notes && <p className="truncate text-xs text-muted">{it.notes}</p>}
                </div>
              </div>
            )}
          />
        </div>
      )}
      {open && !loadingDetails && !loadError && visibleItems.length === 0 && (
        <p className="mt-2 text-sm text-muted">{t("visitCard.empty")}</p>
      )}
      <Dialog open={Boolean(lightboxSrc)} onOpenChange={(o) => { if (!o) setLightboxSrc(null); }}>
        <DialogContent className="max-w-screen-sm p-0 overflow-hidden" aria-describedby={undefined}>
          {lightboxSrc && (
            <ImageWithSpinner
              src={lightboxSrc}
              alt=""
              className="w-full h-auto max-h-[90vh] object-contain"
              spinnerClassName="rounded-none"
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t("visitCard.deleteConfirmTitle")}
        description={t("visitCard.deleteConfirmMessage")}
        confirmLabel={t("visitCard.delete")}
        destructive
        pending={deleting}
        onConfirm={handleDelete}
      >
        {deleteError && <p role="alert" className="text-sm text-text">{deleteError}</p>}
      </ConfirmDialog>
    </Card>
  );
}
