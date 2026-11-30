import { Link, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { BookOpen, Compass, FolderKanban } from "lucide-react";
import { AccountMenu } from "./AccountMenu";

const DESKTOP_NAV_ITEMS = [
  { to: "/descobrir", labelKey: "nav.discover", Icon: Compass },
  { to: "/places", labelKey: "nav.diary", Icon: BookOpen },
  { to: "/collections", labelKey: "nav.collections", Icon: FolderKanban },
] as const;

export function TopNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 hidden border-b-[3px] border-foreground bg-surface md:block">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link
          to="/places"
          className="group inline-flex shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <img
            src="/bora-ali-mark.svg"
            alt=""
            aria-hidden="true"
            className="h-8 w-8 shrink-0 select-none object-contain transition-transform duration-150 group-hover:-translate-y-0.5"
            draggable={false}
          />
          <span className="font-fraunces text-xl font-black uppercase tracking-tight text-text">
            Boora Ali
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-2">
          {DESKTOP_NAV_ITEMS.map(({ to, labelKey, Icon }) => {
            const active =
              to === "/places"
                ? pathname === "/places" || pathname.startsWith("/places/")
                : pathname === to || pathname.startsWith(`${to}/`);

            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-2 border-[3px] px-3.5 text-xs font-black uppercase tracking-wider transition-[transform,box-shadow,background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? "border-foreground bg-primary text-primary-foreground shadow-[3px_3px_0_var(--color-shadow)]"
                    : "border-transparent text-muted hover:border-foreground hover:bg-background hover:text-text"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <AccountMenu embedded />
      </div>
    </header>
  );
}
