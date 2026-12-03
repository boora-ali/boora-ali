import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { ImageIcon, MapPin, Map as MapIcon } from "lucide-react";
import { toast } from "sonner";
import { shareService, type ShareDetail } from "../services/share.service";
import { useAuth } from "../contexts/useAuth";
import { getMapsHref, sanitizeUrl } from "../utils/url";
import NotFoundPage from "./NotFoundPage";
import { getApiErrorState } from "../services/api-errors";
import { PageState } from "../components/ui/PageState";
import { ImageWithSpinner } from "../components/ui/ImageWithSpinner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "../components/ui/Skeleton";
import { ShareShell } from "../components/share/ShareShell";

export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  const { t } = useTranslation();
  const nav = useNavigate();
  const { user } = useAuth();

  const [data, setData] = useState<ShareDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [importing, setImporting] = useState(false);
  const hasToken = Boolean(token);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    shareService
      .getShare(token)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsError(true);
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const title = data ? `${data.name} — Boora Ali` : "Boora Ali";
  const mapsHref = data
    ? getMapsHref({
        mapsUrl: data.maps_url,
        latitude: data.latitude,
        longitude: data.longitude,
      })
    : "";

  async function handleImport() {
    if (!token) return;
    setImporting(true);
    try {
      const result = await shareService.importShare(token);
      nav(`/places/${result.public_id}`, { state: { refreshAfterImport: true } });
    } catch (err) {
      const apiError = getApiErrorState(err, t("share.import_error"));
      toast.error(apiError.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <PageState
        loading={hasToken && isLoading}
        loadingNode={(
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
            <Skeleton className="aspect-[16/9] w-full rounded-lg" />
            <Skeleton className="h-8 w-2/3 rounded-full" />
            <Skeleton className="h-4 w-1/3 rounded-full" />
          </div>
        )}
        error={!hasToken || isError ? " " : ""}
        errorNode={<NotFoundPage />}
      >
        {data ? (
          <ShareShell
            label={t("share.snapshot_label")}
            signedIn={Boolean(user)}
            saveLabel={t("share.import_button")}
            savingLabel={t("share.importing")}
            saving={importing}
            saveDisabled={isLoading || isError}
            onSave={handleImport}
            sharePath={`/share/${token}`}
          >
            <div className="overflow-hidden rounded-lg border border-border bg-secondary">
              {data.cover_photo_url ? (
                <ImageWithSpinner
                  src={data.cover_photo_url}
                  alt={data.name}
                  wrapperClassName="aspect-[16/9] w-full"
                  className="aspect-[16/9] w-full object-cover"
                  spinnerClassName="rounded-none"
                />
              ) : (
                <div className="flex aspect-[16/9] w-full items-center justify-center">
                  <ImageIcon className="h-10 w-10 text-muted/60" aria-hidden="true" />
                </div>
              )}
            </div>

            <header>
              <h1 className="break-words text-2xl font-semibold leading-tight text-text sm:text-3xl">{data.name}</h1>
              {data.category && <p className="mt-1 text-base text-muted">{data.category}</p>}
            </header>

            <section aria-labelledby="share-about" className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
              <h2 id="share-about" className="text-lg font-semibold text-text">{t("placeDetail.about")}</h2>
              <p className="flex items-start gap-2 text-base text-text">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <span>{data.address || t("share.no_address")}</span>
              </p>
              {(mapsHref || sanitizeUrl(data.instagram_url)) && (
                <div className="flex flex-wrap gap-2">
                  {mapsHref && (
                    <Button asChild variant="outline" size="sm">
                      <a href={mapsHref} target="_blank" rel="noopener noreferrer">
                        <MapIcon aria-hidden="true" />
                        {t("share.view_maps")}
                      </a>
                    </Button>
                  )}
                  {sanitizeUrl(data.instagram_url) && (
                    <Button asChild variant="outline" size="sm">
                      <a href={sanitizeUrl(data.instagram_url)} target="_blank" rel="noopener noreferrer">
                        {t("share.view_instagram")}
                      </a>
                    </Button>
                  )}
                </div>
              )}
            </section>
          </ShareShell>
        ) : null}
      </PageState>
    </>
  );
}
