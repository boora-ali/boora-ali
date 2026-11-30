import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Compass } from "lucide-react";
import { toast } from "sonner";
import { BundleStrip } from "./BundleStrip";
import {
  loadSessionCoords,
  useDiscovery,
  useDiscoveryConfig,
  useSaveDiscovered,
} from "../../hooks/useDiscovery";
import type { DiscoveredPlace } from "../../types/discovery";

export function AroundYouStrip() {
  const { t } = useTranslation();
  const { data: config } = useDiscoveryConfig(true);
  const coords = loadSessionCoords();
  const shouldFetch = Boolean(config?.enabled && coords);

  const { data, markSaved } = useDiscovery({
    lat: coords?.lat,
    lng: coords?.lng,
    enabled: shouldFetch,
  });
  const { mutateAsync: savePlace, savingId } = useSaveDiscovered();

  if (!config?.enabled) {
    return null;
  }

  const handleSave = async (place: DiscoveredPlace) => {
    try {
      const res = await savePlace({
        externalSource: place.external_source,
        externalId: place.external_id,
      });
      markSaved(place.external_id, res.place.public_id);
      toast.success(t("discovery.savedToast"));
    } catch {
      toast.error(t("discovery.saveError"));
    }
  };

  return (
    <section
      aria-label={t("discovery.aroundYou")}
      className="border-[3px] border-foreground bg-surface p-4 shadow-[4px_4px_0_var(--color-shadow)] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-xs font-black uppercase tracking-[0.12em] text-text">
            {t("discovery.aroundYou")}
          </h2>
        </div>
        <Link
          to="/descobrir"
          className="text-xs font-black uppercase text-primary hover:underline"
        >
          {t("discovery.seeAll")}
        </Link>
      </div>

      {data && data.status === "ok" && data.bundles.length > 0 ? (
        <BundleStrip
          status={data.status}
          places={data.places}
          bundles={data.bundles}
          savingId={savingId}
          onSave={handleSave}
          compact
        />
      ) : (
        <p className="text-xs font-medium text-muted">
          {t("discovery.subtitle")}
        </p>
      )}
    </section>
  );
}
