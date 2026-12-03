import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useUnsavedChangesGuard } from "../../contexts/unsaved-changes";

type Props = {
  /** Logical parent route, used when there is no in-app history to go back to. */
  fallbackTo?: string;
  label?: string;
  onBeforeNavigate?: () => boolean;
};

/** The single back control of secondary pages (spec: app-navigation). */
export function BackButton({ fallbackTo = "/places", label, onBeforeNavigate }: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { requestLeave } = useUnsavedChangesGuard();

  function goBack() {
    if (onBeforeNavigate && !onBeforeNavigate()) return;
    requestLeave(() => {
      if (window.history.state?.idx > 0) {
        navigate(-1);
        return;
      }
      navigate(fallbackTo);
    });
  }

  return (
    <div className="mb-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 gap-1.5 px-2 text-muted hover:text-text"
        onClick={goBack}
      >
        <ArrowLeft aria-hidden="true" />
        {label || t("common.back")}
      </Button>
    </div>
  );
}
