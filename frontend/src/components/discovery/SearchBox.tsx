import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Bookmark, Check, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { useDebounce } from "../../hooks/useDebounce";
import { useDiscoverySearch } from "../../hooks/useDiscovery";
import type { DiscoveredPlace, DiscoveryBBox } from "../../types/discovery";

interface SearchBoxProps {
  bbox: DiscoveryBBox | null;
  labels: string[];
  savingId: string | null;
  onSave: (place: DiscoveredPlace) => void;
  onSelectPlace?: (place: DiscoveredPlace) => void;
}

export function SearchBox({
  bbox,
  labels,
  savingId,
  onSave,
  onSelectPlace,
}: SearchBoxProps) {
  const { t } = useTranslation();
  const [rawQuery, setRawQuery] = useState("");
  const debouncedQuery = useDebounce(rawQuery, 400);
  const trimmed = debouncedQuery.trim();
  const isOpen = rawQuery.trim().length > 0;

  const { data, isLoading } = useDiscoverySearch({
    q: trimmed,
    bbox,
    labels,
    enabled: trimmed.length >= 1,
  });

  const isShortQuery = trimmed.length > 0 && trimmed.length < 3;

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-muted"
          aria-hidden="true"
        />
        <Input
          value={rawQuery}
          onChange={(e) => setRawQuery(e.target.value)}
          placeholder={t("discovery.search.placeholder")}
          aria-label={t("discovery.search.placeholder")}
          className="pl-9 pr-9"
        />
        {rawQuery && (
          <button
            type="button"
            onClick={() => setRawQuery("")}
            aria-label={t("discovery.search.clear")}
            className="absolute right-2.5 p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          role="region"
          aria-label={t("discovery.search.placeholder")}
          className="mt-2 max-h-96 overflow-y-auto border-[3px] border-foreground bg-surface p-3 shadow-[6px_6px_0_var(--color-shadow)] space-y-4"
        >
          {isLoading && (
            <div className="flex items-center gap-2 py-2 text-xs font-bold text-muted">
              <LoadingSpinner className="h-4 w-4" />
              {t("common.loading")}
            </div>
          )}

          {/* Section 1: In your diary */}
          <section aria-label={t("discovery.search.inYourDiary")}>
            <h3 className="text-xs font-black uppercase tracking-wider text-muted">
              {t("discovery.search.inYourDiary")}
            </h3>
            {data && data.diary.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {data.diary.map((place) => (
                  <li key={place.public_id}>
                    <Link
                      to={`/places/${place.public_id}`}
                      className="flex items-center justify-between border-[2px] border-foreground bg-background px-3 py-2 text-sm font-bold text-text hover:border-primary"
                    >
                      <span className="truncate">{place.name}</span>
                      <span className="ml-2 shrink-0 text-xs font-semibold text-muted">
                        {place.categories?.map((c) => c.name).join(", ") || ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : !isLoading && data ? (
              <p className="mt-1 text-xs text-muted">
                {t("discovery.search.noDiaryResults")}
              </p>
            ) : null}
          </section>

          {/* Section 2: Around you */}
          <section aria-label={t("discovery.search.aroundYou")}>
            <h3 className="text-xs font-black uppercase tracking-wider text-muted">
              {t("discovery.search.aroundYou")}
            </h3>
            {isShortQuery ? (
              <p className="mt-1 text-xs text-muted">
                {t("discovery.search.typeMoreHint")}
              </p>
            ) : data?.external_status === "resting" ? (
              <p className="mt-1 text-xs font-semibold text-muted">
                {t("discovery.search.externalResting")}
              </p>
            ) : data?.external_status === "unavailable" ? (
              <p className="mt-1 text-xs font-semibold text-muted">
                {t("discovery.search.externalUnavailable")}
              </p>
            ) : data && data.around.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {data.around.map((place) => {
                  const isSaving = savingId === place.external_id;
                  return (
                    <li
                      key={place.external_id}
                      className="flex items-center justify-between gap-2 border-[2px] border-foreground bg-background px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPlace?.(place)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-bold text-text hover:text-primary">
                          {place.name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {place.categories[0] || place.address}
                        </p>
                      </button>
                      {place.in_diary ? (
                        <span className="inline-flex shrink-0 items-center gap-1 border-[2px] border-foreground px-2 py-1 text-[10px] font-black uppercase text-text">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          {t("discovery.inYourDiary")}
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSaving}
                          onClick={() => onSave(place)}
                        >
                          {isSaving ? (
                            <LoadingSpinner className="h-3.5 w-3.5" />
                          ) : (
                            <>
                              <Bookmark
                                className="mr-1 h-3 w-3"
                                aria-hidden="true"
                              />
                              {t("discovery.save")}
                            </>
                          )}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : !isLoading && data ? (
              <p className="mt-1 text-xs text-muted">
                {t("discovery.search.noAroundResults")}
              </p>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
