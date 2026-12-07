import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

type DraftBannerProps = {
  savedAt: string;
  onContinue: () => void;
  onDiscard: () => void;
};

/** Calm inline notice offering a saved draft. Never applied automatically. */
export function DraftBanner({ savedAt, onContinue, onDiscard }: DraftBannerProps) {
  const { t, i18n } = useTranslation();
  const date = new Date(savedAt).toLocaleString(i18n.language || "pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm"
    >
      <p>{t("draft.found", { date })}</p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onContinue}>
          {t("draft.continue")}
        </Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDiscard}>
          {t("draft.discard")}
        </Button>
      </div>
    </div>
  );
}
