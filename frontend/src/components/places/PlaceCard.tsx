import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { ExternalLink, ImageIcon, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Place } from "../../types/place";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { placeMetaLine } from "../../utils/place-meta";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "../ui/context-menu";
import { placesService } from "../../services/places.service";
import { shareService } from "../../services/share.service";

interface PlaceCardProps {
  place: Place;
  /** Kept for API compatibility; cards no longer stagger-animate. */
  index?: number;
  onDeleted?: () => void;
}

/**
 * Photo-first card (spec: screen-focus): photo, name, one meta line. Secondary actions
 * (map, Instagram) live on the place page; share/delete stay in the long-press menu.
 */
export function PlaceCard({ place, onDeleted }: PlaceCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [sharing, setSharing] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const meta = placeMetaLine(place);
  const href = `/places/${place.public_id}`;

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    try {
      const { url } = await shareService.createShare(place.public_id);
      if (navigator.share) {
        await navigator.share({ title: place.name, url }).catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          navigator.clipboard.writeText(url).catch(() => {});
          toast.success(t("share.copied"));
        });
      } else {
        await navigator.clipboard.writeText(url).catch(() => {});
        toast.success(t("share.copied"));
      }
    } finally {
      setSharing(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      await placesService.remove(place.public_id);
      setDeleteConfirmOpen(false);
      toast.success(t("placeDetail.deletedToast"));
      onDeleted?.();
    } catch {
      toast.error(t("common.error"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <article className="group relative select-none overflow-hidden card-lift rounded-lg border border-border bg-surface text-text shadow-soft touch-manipulation [-webkit-touch-callout:none]">
          <ImageWithSpinner
            src={place.cover_photo || undefined}
            alt=""
            wrapperClassName="aspect-[4/3] w-full"
            className="aspect-[4/3] w-full object-cover"
            spinnerClassName="rounded-none"
            fallback={
              <div className="flex aspect-[4/3] w-full items-center justify-center bg-secondary">
                <ImageIcon className="h-8 w-8 text-muted/60" aria-hidden="true" />
              </div>
            }
          />

          <div className="p-3 sm:p-4">
            <h3 className="truncate text-base font-semibold leading-snug">
              <Link
                to={href}
                className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-has-[:focus-visible]:underline"
              >
                {place.name}
              </Link>
            </h3>
            {meta && <p className="mt-0.5 truncate text-sm text-muted">{meta}</p>}
          </div>
          <span className="pointer-events-none absolute inset-0 rounded-lg ring-ring group-has-[:focus-visible]:ring-2" aria-hidden="true" />
        </article>
      </ContextMenuTrigger>

      <ContextMenuContent>
        <ContextMenuItem onClick={() => navigate(href)}>
          <ExternalLink className="mr-2 h-4 w-4" />
          {t("common.open")}
        </ContextMenuItem>
        <ContextMenuItem onClick={handleShare}>
          <Share2 className="mr-2 h-4 w-4" />
          {t("share.button")}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => setDeleteConfirmOpen(true)} className="text-danger focus:text-danger">
          <Trash2 className="mr-2 h-4 w-4" />
          {t("common.delete")}
        </ContextMenuItem>
      </ContextMenuContent>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t("placeDetail.deleteConfirmTitle")}
        description={t("placeDetail.deleteConfirmMessage")}
        confirmLabel={t("common.delete")}
        destructive
        pending={deleting}
        onConfirm={handleDelete}
      />
    </ContextMenu>
  );
}
