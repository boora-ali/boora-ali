import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { ImageIcon, Map as MapIcon } from "lucide-react";
import { toast } from "sonner";
import { shareService, type CollectionShareDetail } from "../services/share.service";
import { ImageWithSpinner } from "../components/ui/ImageWithSpinner";
import { PageState } from "../components/ui/PageState";
import NotFoundPage from "./NotFoundPage";
import { getMapsHref } from "../utils/url";
import { useAuth } from "../contexts/useAuth";
import { getApiErrorState } from "../services/api-errors";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { ShareShell } from "../components/share/ShareShell";

const SHARE_POLL_INTERVAL_MS = 1000;
const SHARE_POLL_TIMEOUT_MS = 15000;

export default function CollectionSharePage() {
  const { token } = useParams<{ token: string }>();
  const { t } = useTranslation();
  const nav = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<CollectionShareDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const hasToken = Boolean(token);
  const [loading, setLoading] = useState(hasToken);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const load = async () => {
      attempts += 1;
      try {
        const result = await shareService.getCollectionShare(token);
        if (cancelled) return;
        setData(result);
        setLoading(false);
        window.clearInterval(interval);
      } catch {
        if (cancelled) return;
        if (attempts * SHARE_POLL_INTERVAL_MS >= SHARE_POLL_TIMEOUT_MS) {
          setNotFound(true);
          setLoading(false);
          window.clearInterval(interval);
        }
      }
    };

    void load();
    const interval = window.setInterval(() => {
      void load();
    }, SHARE_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [token]);

  const title = data ? `${data.name} — Boora Ali` : "Boora Ali";

  const places = useMemo(() => data?.places ?? [], [data]);

  async function handleSaveCollection() {
    if (!token) return;
    setSaving(true);
    try {
      const result = await shareService.saveCollectionShare(token);
      nav(`/collections/${result.public_id}`);
    } catch (err) {
      const apiError = getApiErrorState(err, t("collections.save_error"));
      toast.error(apiError.message);
    } finally {
      setSaving(false);
    }
  }

  if (!hasToken) {
    return <NotFoundPage />;
  }

  if (notFound) {
    return <NotFoundPage />;
  }

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <PageState
        loading={loading && !data}
        loadingNode={(
          <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4 py-6 sm:px-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="aspect-[4/3] w-full rounded-lg" />
            ))}
          </div>
        )}
      >
        {data ? (
          <ShareShell
            label={t("share.collectionLabel")}
            signedIn={Boolean(user) && !authLoading}
            saveLabel={t("share.saveCollection")}
            savingLabel={t("collections.saving")}
            saving={saving}
            saveDisabled={authLoading}
            onSave={handleSaveCollection}
            sharePath={`/share/collections/${token}`}
          >
            <header className="flex items-center gap-4">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-secondary text-2xl"
                aria-hidden="true"
              >
                {data.emoji}
              </span>
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold leading-tight text-text">{data.name}</h1>
                <p className="mt-0.5 text-base text-muted">
                  {t("collections.placesCount", { count: data.place_count })}
                  {data.description ? ` · ${data.description}` : ""}
                </p>
              </div>
            </header>

            {places.length === 0 ? (
              <EmptyState title={t("collections.emptyPlaces")} />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {places.map((place) => {
                  const mapsHref = getMapsHref({
                    mapsUrl: place.maps_url,
                    latitude: place.latitude !== null && place.latitude !== undefined ? Number(place.latitude) : null,
                    longitude: place.longitude !== null && place.longitude !== undefined ? Number(place.longitude) : null,
                  });
                  return (
                    <li key={place.source_public_id}>
                      <article className="overflow-hidden rounded-lg border border-border bg-surface shadow-soft">
                        {place.cover_photo_url ? (
                          <ImageWithSpinner
                            src={place.cover_photo_url}
                            alt={place.name}
                            wrapperClassName="aspect-[4/3] w-full"
                            className="aspect-[4/3] w-full object-cover"
                            spinnerClassName="rounded-none"
                          />
                        ) : (
                          <div className="flex aspect-[4/3] w-full items-center justify-center bg-secondary">
                            <ImageIcon className="h-8 w-8 text-muted/60" aria-hidden="true" />
                          </div>
                        )}
                        <div className="space-y-2 p-4">
                          <h2 className="text-base font-semibold text-text">{place.name}</h2>
                          <p className="text-sm text-muted">
                            {[place.category, place.address].filter(Boolean).join(" · ")}
                          </p>
                          {place.notes && <p className="line-clamp-3 text-sm text-text">{place.notes}</p>}
                          {mapsHref && (
                            <a
                              href={mapsHref}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                            >
                              <MapIcon className="h-4 w-4" aria-hidden="true" />
                              {t("share.view_maps")}
                            </a>
                          )}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          </ShareShell>
        ) : null}
      </PageState>
    </>
  );
}
