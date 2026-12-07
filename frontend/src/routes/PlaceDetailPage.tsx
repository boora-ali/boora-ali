import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Check,
  FolderPlus,
  ImageIcon,
  MapPin,
  Map as MapIcon,
  Pencil,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { shareService } from "../services/share.service";
import { placesService, type PlaceWithVisits } from "../services/places.service";
import { visitsService } from "../services/visits.service";
import { collectionsService, type Collection } from "../services/collections.service";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Badge } from "../components/ui/Badge";
import { LoadingState } from "../components/ui/LoadingState";
import { EmptyState } from "../components/ui/EmptyState";
import { VisitCard } from "../components/visits/VisitCard";
import { BackButton } from "../components/ui/BackButton";
import { MapModal } from "../components/ui/MapModal";
import { ImageWithSpinner } from "../components/ui/ImageWithSpinner";
import { SectionLoading } from "../components/ui/SectionLoading";
import { OverflowMenu } from "../components/ui/OverflowMenu";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { fmtPrice } from "../utils/formatters";
import { ratingLabel } from "../utils/rating-level";
import { sanitizeUrl } from "../utils/url";
import { notifyPlacesChanged } from "../utils/places-state";
import NotFoundPage from "./NotFoundPage";

const COORDS_POLL_INTERVAL_MS = 1000;
const IMPORTED_COVER_POLL_INTERVAL_MS = 500;
const IMPORTED_COVER_POLL_TIMEOUT_MS = 15000;

type LocationState = {
  refreshAfterImport?: boolean;
};

async function sharePlace(placePublicId: string, placeName: string, copiedMessage: string) {
  const { url } = await shareService.createShare(placePublicId);
  if (navigator.share) {
    try {
      await navigator.share({ title: placeName, url });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }
  await navigator.clipboard?.writeText(url).catch(() => {});
  toast.success(copiedMessage);
}

function SummaryStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md bg-secondary/60 p-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold text-text">{value}</dd>
    </div>
  );
}

export default function PlaceDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  const refreshAfterImport = (location.state as LocationState | null)?.refreshAfterImport === true;
  const [place, setPlace] = useState<PlaceWithVisits | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [coverLightboxOpen, setCoverLightboxOpen] = useState(false);
  const [collectionSheetOpen, setCollectionSheetOpen] = useState(false);
  const [collections, setCollections] = useState<Collection[] | null>(null);
  const [placeCollectionIds, setPlaceCollectionIds] = useState<Set<string>>(new Set());
  const collectionsLoaded = useRef(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newEmoji, setNewEmoji] = useState("📍");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;

    placesService.get(id!).then((loadedPlace) => {
      if (!cancelled) {
        setPlace(loadedPlace);
      }
    }).catch((error) => {
      if (error.isNotFound) {
        setNotFound(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!id || place?.coords_status !== "pending") return;

    const interval = window.setInterval(() => {
      placesService.get(id).then((loadedPlace) => {
        setPlace(loadedPlace);
        if (loadedPlace.coords_status && loadedPlace.coords_status !== "pending") {
          notifyPlacesChanged();
        }
      }).catch((error) => {
        if (error.isNotFound) {
          setNotFound(true);
        }
      });
    }, COORDS_POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [id, place?.coords_status]);

  useEffect(() => {
    if (!id || !refreshAfterImport || place?.cover_photo) return;

    let cancelled = false;
    let attempt = 0;

    const interval = window.setInterval(async () => {
      attempt += 1;

      try {
        const loadedPlace = await placesService.get(id);
        if (cancelled) return;

        setPlace(loadedPlace);
        if (loadedPlace.cover_photo) {
          notifyPlacesChanged();
          window.clearInterval(interval);
          return;
        }
      } catch (error) {
        if (!cancelled && (error as { isNotFound?: boolean }).isNotFound) {
          setNotFound(true);
          window.clearInterval(interval);
          return;
        }
      }

      if (attempt * IMPORTED_COVER_POLL_INTERVAL_MS >= IMPORTED_COVER_POLL_TIMEOUT_MS) {
        window.clearInterval(interval);
      }
    }, IMPORTED_COVER_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [id, place?.cover_photo, refreshAfterImport]);

  useEffect(() => {
    if (!place) return;
    if (collectionsLoaded.current) return;
    collectionsLoaded.current = true;
    collectionsService.list().then((data) => {
      setCollections(data);
      const ids = new Set(
        data.filter((c) => c.place_public_ids.includes(place.public_id)).map((c) => c.public_id)
      );
      setPlaceCollectionIds(ids);
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.public_id]);

  function openCollectionSheet() {
    setCollectionSheetOpen(true);
  }

  async function handleToggleCollection(collectionId: string) {
    if (!place) return;
    const inCollection = placeCollectionIds.has(collectionId);
    if (inCollection) {
      await collectionsService.removePlace(collectionId, place.public_id);
      setPlaceCollectionIds((prev) => {
        const next = new Set(prev);
        next.delete(collectionId);
        return next;
      });
    } else {
      await collectionsService.addPlace(collectionId, place.public_id);
      setPlaceCollectionIds((prev) => new Set([...prev, collectionId]));
    }
  }

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !place) return;
    setCreating(true);
    try {
      const created = await collectionsService.create({
        name: newName.trim(),
        emoji: newEmoji.trim() || "📍",
        description: "",
      });
      await collectionsService.addPlace(created.public_id, place.public_id);
      setCollections((prev) => (prev ? [...prev, created] : [created]));
      setPlaceCollectionIds((prev) => new Set([...prev, created.public_id]));
      setNewName("");
      setNewEmoji("📍");
      setShowCreateForm(false);
    } finally {
      setCreating(false);
    }
  }

  async function handleDeletePlace() {
    if (!place || deleting) return;
    setDeleting(true);
    try {
      await placesService.remove(place.public_id);
      notifyPlacesChanged();
      toast.success(t("placeDetail.deletedToast"));
      nav("/places");
    } catch {
      toast.error(t("common.error"));
    } finally {
      setDeleting(false);
    }
  }

  if (notFound) {
    return <NotFoundPage />;
  }

  if (!place) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6">
        <LoadingState variant="detail" />
      </div>
    );
  }

  const hasConsumables = place.consumables_count > 0;
  const coordsStatus =
    place.coords_status ??
    (place.latitude && place.longitude ? "resolved" : place.maps_url ? "pending" : "resolved");
  const hasCoordinates = Boolean(place.latitude && place.longitude);
  const canOpenMap = coordsStatus === "resolved" && hasCoordinates;
  const mapsUrl = sanitizeUrl(place.maps_url);
  const instagramUrl = sanitizeUrl(place.instagram_url);
  const categories = place.categories?.map((category) => category.name).join(", ") || place.category;
  const newVisitHref = `/places/${place.public_id}/visits/new`;
  const hasAbout = Boolean(place.address || instagramUrl || mapsUrl || hasCoordinates || place.notes);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <BackButton fallbackTo="/places" />

      <div className="overflow-hidden rounded-lg border border-border bg-secondary">
        <button
          type="button"
          className="block w-full cursor-zoom-in disabled:cursor-default"
          onClick={() => place.cover_photo && setCoverLightboxOpen(true)}
          disabled={!place.cover_photo}
          aria-label={place.cover_photo ? t("placeDetail.openPhoto") : undefined}
        >
          <ImageWithSpinner
            src={place.cover_photo || undefined}
            alt={place.name}
            wrapperClassName="aspect-[16/9] w-full"
            className="aspect-[16/9] w-full object-cover"
            spinnerClassName="rounded-none"
            fallback={
              <div className="flex aspect-[16/9] w-full items-center justify-center">
                <ImageIcon className="h-10 w-10 text-muted/60" aria-hidden="true" />
              </div>
            }
          />
        </button>
      </div>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-2xl font-semibold leading-tight text-text sm:text-3xl">{place.name}</h1>
          {categories && <p className="mt-1 text-base text-muted">{categories}</p>}
          <div className="mt-3">
            <Badge status={place.status} />
          </div>
        </div>

        <div className="flex items-center gap-2" data-testid="place-detail-actions">
          <Button asChild className="flex-1 sm:flex-none">
            <Link to={newVisitHref}>
              <Plus aria-hidden="true" />
              {t("placeDetail.visits.add")}
            </Link>
          </Button>
          <OverflowMenu
            label={t("placeDetail.actionsFor", { name: place.name })}
            items={[
              {
                label: t("share.button"),
                icon: Share2,
                onSelect: () => void sharePlace(place.public_id, place.name, t("share.copied")),
              },
              {
                label:
                  placeCollectionIds.size > 0
                    ? t("collections.in_collections", { count: placeCollectionIds.size })
                    : t("collections.add_to"),
                icon: FolderPlus,
                onSelect: openCollectionSheet,
              },
              {
                label: t("placeDetail.edit"),
                icon: Pencil,
                onSelect: () => nav(`/places/${place.public_id}/edit`),
              },
              {
                label: t("placeDetail.delete"),
                icon: Trash2,
                destructive: true,
                onSelect: () => setDeleteConfirmOpen(true),
              },
            ]}
          />
        </div>
      </header>

      {hasAbout && (
        <section aria-labelledby="place-about" className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
          <h2 id="place-about" className="text-lg font-semibold text-text">{t("placeDetail.about")}</h2>

          {place.address && (
            <p className="flex items-start gap-2 text-base text-text">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <span>{place.address}</span>
            </p>
          )}

          {coordsStatus !== "resolved" && (
            <p role="status" className="rounded-md bg-secondary px-3 py-2 text-sm text-text">
              {coordsStatus === "pending" ? t("placeDetail.coordsPending") : t("placeDetail.coordsFailed")}
            </p>
          )}

          {(canOpenMap || mapsUrl || instagramUrl) && (
            <div className="flex flex-wrap gap-2">
              {canOpenMap && (
                <Button type="button" variant="outline" size="sm" onClick={() => setMapOpen(true)}>
                  <MapIcon aria-hidden="true" />
                  {t("placeDetail.maps")}
                </Button>
              )}
              {mapsUrl && !canOpenMap && (
                <Button asChild variant="outline" size="sm">
                  <a href={mapsUrl} target="_blank" rel="noreferrer">
                    <MapIcon aria-hidden="true" />
                    {t("placeDetail.maps")}
                  </a>
                </Button>
              )}
              {instagramUrl && (
                <Button asChild variant="outline" size="sm">
                  <a href={instagramUrl} target="_blank" rel="noreferrer">
                    {t("placeDetail.instagram")}
                  </a>
                </Button>
              )}
            </div>
          )}

          {place.notes && <p className="whitespace-pre-line text-base leading-relaxed text-text">{place.notes}</p>}
        </section>
      )}

      <section aria-labelledby="place-summary" className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <h2 id="place-summary" className="text-lg font-semibold text-text">{t("placeDetail.consumables.title")}</h2>
        {hasConsumables ? (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryStat label={t("placeDetail.consumables.items")} value={place.consumables_count} />
            <SummaryStat
              label={t("placeDetail.consumables.avgRating")}
              value={place.average_consumable_rating == null ? t("common.na") : (ratingLabel(t, place.average_consumable_rating) ?? t("common.na"))}
            />
            <SummaryStat
              label={t("placeDetail.consumables.totalSpent")}
              value={place.total_consumed_amount == null ? t("common.na") : fmtPrice(place.total_consumed_amount)}
            />
          </dl>
        ) : (
          <p className="text-base text-muted">{t("placeDetail.consumables.empty")}</p>
        )}
      </section>

      <section aria-labelledby="place-visits" className="space-y-3">
        <h2 id="place-visits" className="text-lg font-semibold text-text">
          {t("placeDetail.visits.title", { count: place.visits.length })}
        </h2>

        {place.visits.length === 0 ? (
          <EmptyState title={t("placeDetail.visits.empty")} />
        ) : (
          <ul className="space-y-3">
            {place.visits.map((v) => (
              <li key={v.public_id}>
                <VisitCard
                  visit={v}
                  onEdit={() => nav(`/visits/${v.public_id}/edit`, { state: { visit: v, placePublicId: place.public_id } })}
                  onDelete={async () => {
                    await visitsService.remove(v.public_id);
                    const refreshed = await placesService.get(id!);
                    setPlace(refreshed);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canOpenMap && (
        <MapModal
          open={mapOpen}
          onClose={() => setMapOpen(false)}
          name={place.name}
          latitude={place.latitude ?? ""}
          longitude={place.longitude ?? ""}
          mapsUrl={place.maps_url}
        />
      )}

      <Dialog open={coverLightboxOpen} onOpenChange={setCoverLightboxOpen}>
        <DialogContent className="max-w-screen-md overflow-hidden p-0" aria-describedby={undefined}>
          <ImageWithSpinner
            src={place.cover_photo || undefined}
            alt={place.name}
            wrapperClassName="w-full"
            className="h-auto max-h-[90vh] w-full object-contain"
            spinnerClassName="rounded-none"
          />
        </DialogContent>
      </Dialog>

      <Sheet open={collectionSheetOpen} onOpenChange={setCollectionSheetOpen}>
        <SheetContent side="right" className="w-80 overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t("collections.add_to")}</SheetTitle>
            <SheetDescription>{t("collections.add_to_description")}</SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-2 px-4">
            {collections === null ? (
              <SectionLoading message={t("common.loading")} className="py-1" />
            ) : (
              <>
                {collections.map((c) => {
                  const inCollection = placeCollectionIds.has(c.public_id);
                  return (
                    <button
                      key={c.public_id}
                      type="button"
                      aria-pressed={inCollection}
                      onClick={() => handleToggleCollection(c.public_id)}
                      className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-ring ${
                        inCollection
                          ? "border-primary bg-primary/10 text-text"
                          : "border-border bg-surface text-text hover:bg-secondary"
                      }`}
                    >
                      <span className="text-lg" aria-hidden="true">{c.emoji}</span>
                      <span className="flex-1 font-medium">{c.name}</span>
                      {inCollection && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}
                    </button>
                  );
                })}
                <div className="border-t border-border pt-3">
                  {showCreateForm ? (
                    <form onSubmit={handleCreateCollection} className="space-y-3">
                      <div className="flex gap-2">
                        <Input
                          type="text"
                          value={newEmoji}
                          onChange={(e) => setNewEmoji(e.target.value)}
                          className="w-14 text-center"
                          maxLength={4}
                          aria-label={t("collections.emoji_label")}
                        />
                        <Input
                          type="text"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder={t("collections.name_placeholder")}
                          aria-label={t("collections.name_label")}
                          className="flex-1"
                          required
                          autoFocus
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={creating}>
                          {t("collections.create")}
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreateForm(false)}>
                          {t("common.cancel")}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setShowCreateForm(true)}>
                      <Plus aria-hidden="true" />
                      {t("collections.new")}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t("placeDetail.deleteConfirmTitle")}
        description={`${t("placeDetail.deleteConfirmMessage")} ${t("placeDetail.deleteConfirmRestore")}`}
        confirmLabel={t("placeDetail.delete")}
        destructive
        pending={deleting}
        onConfirm={handleDeletePlace}
      />
    </div>
  );
}
