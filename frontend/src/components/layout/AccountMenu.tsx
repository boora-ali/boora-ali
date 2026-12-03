import { useState } from "react";
import { useNavigate } from "react-router";
import { GuardedLink as Link } from "./GuardedLink";
import { useTranslation } from "react-i18next";
import { LogOut, Trash2, UserRound } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "../../contexts/useAuth";
import { ImageWithSpinner } from "../ui/ImageWithSpinner";
import { LanguageToggle } from "../ui/LanguageToggle";
import { DarkModeToggle } from "../ui/DarkModeToggle";
import { CalmModeToggle } from "../ui/CalmModeToggle";
import { NotificationBell } from "./NotificationBell";

const ITEM_CLASS =
  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-text hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring";

/**
 * Click-only account menu with a fixed item order (spec: app-navigation):
 * Conta, Lixeira, Aparência (dark, calm), Idioma, Sair (separated).
 */
export function AccountMenu() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const displayName = user?.display_name || user?.nickname || user?.username || t("account.menu.account");

  const avatar = (size: string) => (
    <ImageWithSpinner
      src={user?.profile_photo_url || undefined}
      alt={t("account.photoAlt")}
      wrapperClassName={`${size} overflow-hidden rounded-full`}
      className={`${size} rounded-full object-cover`}
      spinnerClassName="rounded-full"
      fallback={
        <img
          src="/bora-ali-mark.svg"
          alt=""
          aria-hidden="true"
          className={`${size} select-none object-contain`}
          draggable={false}
        />
      }
    />
  );

  return (
    <div className="flex shrink-0 items-center gap-1">
      <NotificationBell />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-label={t("account.menu.open")}
          >
            {avatar("h-8 w-8")}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-2" data-testid="account-menu">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            {avatar("h-10 w-10")}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text">{displayName}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          </div>

          <nav aria-label={t("account.menu.open")} className="border-t border-border pt-2">
            <Link to="/account" onClick={() => setOpen(false)} className={ITEM_CLASS}>
              <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
              {t("account.menu.account")}
            </Link>
            <Link to="/places/trash" onClick={() => setOpen(false)} className={ITEM_CLASS}>
              <Trash2 className="h-4 w-4 text-muted" aria-hidden="true" />
              {t("account.menu.trash")}
            </Link>
          </nav>

          <section aria-label={t("account.menu.appearance")} className="mt-2 space-y-3 border-t border-border px-3 py-3">
            <p className="text-xs font-medium text-muted">{t("account.menu.appearance")}</p>
            <DarkModeToggle />
            <CalmModeToggle />
          </section>

          <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
            <span className="text-sm text-muted">{t("account.menu.language")}</span>
            <LanguageToggle />
          </div>

          <div className="border-t border-border pt-2">
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await logout();
                navigate("/login", { replace: true });
              }}
              className={`${ITEM_CLASS} w-full text-left`}
            >
              <LogOut className="h-4 w-4 text-muted" aria-hidden="true" />
              {t("account.menu.logout")}
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
