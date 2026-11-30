import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { MapPin, Navigation, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { geocodeAddress } from "../../services/geocoding.service";
import type { CoarseCoords } from "../../hooks/useDiscovery";

const DEFAULT_FALLBACK_CITY = "Manaus, AM";

interface LocationFlowProps {
  profileCity?: string | null;
  onLocationReady: (coords: CoarseCoords) => void;
}

export function LocationFlow({
  profileCity,
  onLocationReady,
}: LocationFlowProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<"explainer" | "locating" | "denied" | "manual">(
    "explainer",
  );
  const [query, setQuery] = useState(profileCity || "");
  const [geocoding, setGeocoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const requestBrowserLocation = () => {
    setErrorMsg("");
    if (!navigator.geolocation) {
      setStep("denied");
      return;
    }
    setStep("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocationReady({
          lat: Number(pos.coords.latitude.toFixed(3)),
          lng: Number(pos.coords.longitude.toFixed(3)),
        });
      },
      () => {
        setStep("denied");
      },
      {
        enableHighAccuracy: false,
        maximumAge: 5 * 60 * 1000,
        timeout: 8000,
      },
    );
  };

  const resolveArea = async (address: string) => {
    const trimmed = address.trim();
    if (!trimmed) return;
    setGeocoding(true);
    setErrorMsg("");
    const result = await geocodeAddress(trimmed);
    setGeocoding(false);
    if (!result) {
      setErrorMsg(t("discovery.location.fallbackNotFound"));
      return;
    }
    onLocationReady({
      lat: Number(result.lat.toFixed(3)),
      lng: Number(result.lon.toFixed(3)),
      label: trimmed,
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void resolveArea(query);
  };

  if (step === "locating") {
    return (
      <div className="mx-auto my-10 max-w-md border-[3px] border-foreground bg-surface p-6 text-center shadow-[6px_6px_0_var(--color-shadow)]">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border-[3px] border-foreground bg-primary text-primary-foreground">
          <LoadingSpinner className="h-5 w-5" />
        </div>
        <p className="text-base font-bold text-text">
          {t("discovery.location.locating")}
        </p>
      </div>
    );
  }

  if (step === "explainer") {
    return (
      <section
        aria-label={t("discovery.location.explainerTitle")}
        className="mx-auto my-8 max-w-lg border-[3px] border-foreground bg-surface p-6 shadow-[6px_6px_0_var(--color-shadow)]"
      >
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center border-[3px] border-foreground bg-primary text-primary-foreground">
          <Navigation className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-black uppercase tracking-tight text-text">
          {t("discovery.location.explainerTitle")}
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-muted">
          {t("discovery.location.explainerBody")}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button
            type="button"
            onClick={requestBrowserLocation}
            className="flex-1"
          >
            <MapPin className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("discovery.location.allowButton")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setStep("manual")}
          >
            {t("discovery.location.manualButton")}
          </Button>
        </div>
      </section>
    );
  }

  const citySuggestion = profileCity || DEFAULT_FALLBACK_CITY;

  return (
    <section
      aria-label={t("discovery.location.deniedTitle")}
      className="mx-auto my-8 max-w-lg border-[3px] border-foreground bg-surface p-6 shadow-[6px_6px_0_var(--color-shadow)]"
    >
      <div className="mb-3 inline-flex h-11 w-11 items-center justify-center border-[3px] border-foreground bg-background text-text">
        <Search className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-black uppercase tracking-tight text-text">
        {step === "denied"
          ? t("discovery.location.deniedTitle")
          : t("discovery.location.explainerTitle")}
      </h2>
      <p className="mt-1.5 text-sm text-muted">
        {t("discovery.location.deniedBody")}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("discovery.location.fallbackPlaceholder")}
          aria-label={t("discovery.location.fallbackPlaceholder")}
          className="flex-1"
        />
        <Button type="submit" disabled={geocoding || !query.trim()}>
          {geocoding ? (
            <LoadingSpinner className="h-4 w-4" />
          ) : (
            t("discovery.location.fallbackSubmit")
          )}
        </Button>
      </form>

      {errorMsg && (
        <p role="alert" className="mt-2 text-xs font-semibold text-danger">
          {errorMsg}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t-[2px] border-foreground/20 pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={geocoding}
          onClick={() => void resolveArea(citySuggestion)}
        >
          {t("discovery.location.fallbackUseCity", { city: citySuggestion })}
        </Button>
      </div>
    </section>
  );
}
