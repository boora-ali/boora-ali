import { Leaf } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Switch } from "@/components/ui/switch";
import { useCalmMode } from "../../hooks/useCalmMode";

export function CalmModeToggle({ withDescription = false }: { withDescription?: boolean }) {
  const { calm, setCalm } = useCalmMode();
  const { t } = useTranslation();
  const id = withDescription ? "calm-mode-switch-full" : "calm-mode-switch";

  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="flex min-w-0 items-start gap-2">
        <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-medium text-text">{t("calmMode.label")}</span>
          {withDescription && (
            <span className="mt-0.5 block text-sm text-muted">{t("calmMode.description")}</span>
          )}
        </span>
      </label>
      <Switch id={id} checked={calm} onCheckedChange={setCalm} />
    </div>
  );
}
