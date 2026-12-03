import { MoonStar } from "lucide-react";
import { useDarkMode } from "../../hooks/useDarkMode";
import { useTranslation } from "react-i18next";
import { Switch } from "@/components/ui/switch";

export function DarkModeToggle() {
  const { dark, toggle } = useDarkMode();
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor="dark-mode-switch" className="flex items-center gap-2 text-sm font-medium text-text">
        <MoonStar className="h-4 w-4 text-muted" aria-hidden="true" />
        {t("darkMode.label")}
      </label>
      <Switch
        id="dark-mode-switch"
        checked={dark}
        onCheckedChange={toggle}
        aria-label={t("darkMode.toggle")}
      />
    </div>
  );
}
