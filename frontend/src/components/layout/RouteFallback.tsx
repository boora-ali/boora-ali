import { useTranslation } from "react-i18next";
import { SectionLoading } from "../ui/SectionLoading";

/**
 * Neutral fallback while a lazy route loads. It must not imitate any specific
 * screen (a places grid on /login reads as a glitch), so it is a quiet, centered
 * status line that fades in only if loading takes a moment.
 */
export function RouteFallback() {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="flex min-h-[60vh] items-center justify-center p-4 motion-safe:animate-[fadeIn_0.2s_ease-out_0.3s_both]"
    >
      <SectionLoading message={t("common.loadingPage")} />
    </div>
  );
}
