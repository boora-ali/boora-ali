import { useContext } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthCtx } from "../contexts/auth";

/** One sentence + one context-aware button (spec: page-layouts). */
export default function NotFoundPage() {
  const { t } = useTranslation();
  // useContext directly: this page also renders outside AuthProvider (e.g. share errors in tests)
  const user = useContext(AuthCtx)?.user ?? null;
  const target = user ? "/places" : "/";

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-12 text-center">
      <MapPinOff className="mb-4 h-10 w-10 text-muted" aria-hidden="true" />
      <h1 className="text-2xl font-semibold text-text">{t("notFound.title")}</h1>
      <p className="mt-2 max-w-md text-base text-muted">{t("notFound.description")}</p>
      <Button asChild className="mt-6">
        <Link to={target}>{user ? t("notFound.toDiary") : t("notFound.toHome")}</Link>
      </Button>
    </main>
  );
}
