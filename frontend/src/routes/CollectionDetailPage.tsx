import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { collectionsService, type CollectionDetail } from "../services/collections.service";
import { shareService } from "../services/share.service";
import type { Place } from "../types/place";
import { BackButton } from "../components/ui/BackButton";
import { PlaceCard } from "../components/places/PlaceCard";
import { PlacesMap } from "../components/places/PlacesMap";
import { Button } from "@/components/ui/button";
import NotFoundPage from "./NotFoundPage";
import { Check, Link as LinkIcon, List, Map as MapIcon, Share2, Trash2, X } from "lucide-react";
import { OverflowMenu } from "../components/ui/OverflowMenu";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState } from "../components/ui/EmptyState";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { PageState } from "../components/ui/PageState";

export default function CollectionDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<{
    status: "idle" | "loading" | "error";
    data: CollectionDetail | null;
  }>({ status: "idle", data: null });
  const [notFound, setNotFound] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Place | null>(null);
  const [removingPlace, setRemovingPlace] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareTokenData, setShareTokenData] = useState<{ token: string; url: string } | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const prevId = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    if (prevId.current === id) return;
    prevId.current = id;

    setState({ status: "loading", data: null });

    collectionsService
      .get(id)
      .then((data) => setState({ status: "idle", data }))
      .catch((err) => {
        if (err?.isNotFound) {
          setNotFound(true);
        } else {
          setState({ status: "error", data: null });
        }
      });
  }, [id]);

  async function handleRemovePlace() {
    if (!id || !removeTarget || removingPlace) return;
    setRemovingPlace(true);
    setRemoveError("");
    try {
      await collectionsService.removePlace(id, removeTarget.public_id);
      setState((prev) => {
        if (!prev.data) return prev;
        const places = prev.data.places.filter((p) => p.public_id !== removeTarget.public_id);
        return { ...prev, data: { ...prev.data, places, place_count: places.length } };
      });
      setRemoveTarget(null);
      toast(t("collections.place_removed"));
    } catch {
      setRemoveError(t("common.error"));
    } finally {
      setRemovingPlace(false);
    }
  }

  async function handleDeleteCollection() {
    if (!id) return;
    setDeleting(true);
    try {
      await collectionsService.delete(id);
      navigate("/collections", { replace: true });
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateShare() {
    if (!id) return;
    setShareLoading(true);
    try {
      const result = await shareService.createCollectionShare(id);
      setShareTokenData(result);
      setShareDialogOpen(true);
    } catch {
      toast.error(t("collections.share_error"));
    } finally {
      setShareLoading(false);
    }
  }

  async function handleCopyShareLink() {
    if (!shareTokenData) return;
    try {
      await navigator.clipboard.writeText(shareTokenData.url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1500);
    } catch {
      toast.error(t("collections.copy_error"));
    }
  }

  async function handleRevokeShare() {
    if (!id || !shareTokenData) return;
    setShareLoading(true);
    try {
      await shareService.revokeCollectionShare(id, shareTokenData.token);
      toast.success(t("collections.share_revoked"));
      setShareDialogOpen(false);
      setShareTokenData(null);
    } catch {
      toast.error(t("collections.share_revoke_error"));
    } finally {
      setShareLoading(false);
    }
  }

  if (notFound) return <NotFoundPage />;
  const collection = state.data;

  if (!collection) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6">
        <PageState
          loading={state.status === "loading"}
          error={state.status === "error" ? t("common.error") : ""}
        >
          {null}
        </PageState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <BackButton fallbackTo="/collections" />
      <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-4">
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-secondary text-2xl"
            aria-hidden="true"
          >
            {collection.emoji}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold leading-tight text-text">{collection.name}</h1>
            <p className="mt-0.5 text-base text-muted">
              {t("collections.placesCount", { count: collection.place_count })}
              {collection.description ? ` · ${collection.description}` : ""}
            </p>
          </div>
        </div>
        <OverflowMenu
          label={t("collections.actionsFor", { name: collection.name })}
          items={[
            { label: t("collections.share"), icon: Share2, onSelect: () => void handleCreateShare(), disabled: shareLoading },
            {
              label: t("collections.delete"),
              icon: Trash2,
              destructive: true,
              disabled: deleting,
              onSelect: () => setShowDeleteDialog(true),
            },
          ]}
        />
      </header>

      {collection.places.length === 0 ? (
        <EmptyState title={t("collections.emptyPlaces")} description={t("collections.emptyPlacesDescription")} />
      ) : (
        <>
          {showMap ? (
            <PlacesMap places={collection.places} />
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-4">
              {collection.places.map((place) => (
                <li key={place.public_id} className="relative">
                  <PlaceCard place={place} />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setRemoveTarget(place)}
                    aria-label={t("collections.removePlaceNamed", { name: place.name })}
                    className="absolute right-2 top-2 z-10 h-10 w-10 rounded-full bg-surface/95"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-center">
            <Button type="button" variant="outline" onClick={() => setShowMap((v) => !v)}>
              {showMap ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
              {showMap ? t("places.map.hide") : t("places.map.show")}
            </Button>
          </div>
        </>
      )}
      <Dialog open={shareDialogOpen} onOpenChange={(open) => { if (!open) setShareDialogOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("collections.share")}</DialogTitle>
            <DialogDescription>{t("collections.share_description")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="break-all rounded-md border border-border bg-secondary/60 p-3 text-sm">
              {shareTokenData?.url ?? ""}
            </div>
            {shareTokenData && (
              <div className="flex gap-2">
                <Button onClick={handleCopyShareLink} disabled={shareLoading}>
                  {shareCopied ? <Check className="mr-2 h-4 w-4" /> : <LinkIcon className="mr-2 h-4 w-4" />}
                  {shareCopied ? t("collections.copied") : t("collections.copy_link")}
                </Button>
                <Button variant="ghost" onClick={handleRevokeShare} disabled={shareLoading}>
                  {t("collections.revoke_share")}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title={t("collections.delete")}
        description={t("collections.delete_confirm")}
        confirmLabel={t("collections.delete")}
        destructive
        pending={deleting}
        onConfirm={handleDeleteCollection}
      />
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title={t("collections.remove_place")}
        description={t("collections.remove_place_confirm", { name: removeTarget?.name })}
        confirmLabel={t("common.remove")}
        destructive
        pending={removingPlace}
        onConfirm={handleRemovePlace}
      >
        {removeError && <p role="alert" className="text-sm text-text">{removeError}</p>}
      </ConfirmDialog>
    </div>
  );
}
