import type { ReactNode } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "../ui/LoadingSpinner";

type ShareShellProps = {
  /** "Lugar compartilhado" / "Coleção compartilhada". */
  label: string;
  children: ReactNode;
  signedIn: boolean;
  /** Signed-in primary action (save a copy to my diary). */
  saveLabel: string;
  savingLabel: string;
  saving: boolean;
  saveDisabled?: boolean;
  onSave: () => void;
  /** Where "Entrar" should come back to. */
  sharePath: string;
};

/**
 * Read-only public share page (spec: page-layouts): brand bar, content, and exactly one
 * primary action in a bottom bar. No edit controls.
 */
export function ShareShell({
  label,
  children,
  signedIn,
  saveLabel,
  savingLabel,
  saving,
  saveDisabled = false,
  onSave,
  sharePath,
}: ShareShellProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-[100dvh] bg-background text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-text">
            <img src="/bora-ali-mark.svg" alt="" className="h-7 w-7" />
            Boora Ali
          </Link>
          <span className="text-sm text-muted">{label}</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-36 pt-6 sm:px-6">{children}</main>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95 px-4 pb-6 pt-4 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2">
          {signedIn ? (
            <Button type="button" size="lg" className="w-full" onClick={onSave} disabled={saving || saveDisabled}>
              {saving && <LoadingSpinner className="h-4 w-4" />}
              {saving ? savingLabel : saveLabel}
            </Button>
          ) : (
            <>
              <Button asChild size="lg" className="w-full">
                <Link to="/register">{t("share.createDiary")}</Link>
              </Button>
              <p className="text-sm text-muted">
                {t("share.haveAccount")}{" "}
                <Link
                  to={`/login?next=${sharePath}`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t("share.signIn")}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
