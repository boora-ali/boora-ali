import { useLocation } from "react-router";
import { GuardedLink as Link } from "./GuardedLink";
import { useTranslation } from "react-i18next";
import { AccountMenu } from "./AccountMenu";
import { PRIMARY_NAV_ITEMS, isNavActive } from "./navItems";

export function TopNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link
          to="/places"
          className="inline-flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <img
            src="/bora-ali-mark.svg"
            alt=""
            aria-hidden="true"
            className="h-7 w-7 shrink-0 select-none object-contain"
            draggable={false}
          />
          <span className="text-lg font-semibold tracking-tight text-text">Boora Ali</span>
        </Link>

        <nav aria-label={t("nav.primary")} className="hidden items-center gap-1 md:flex">
          {PRIMARY_NAV_ITEMS.map(({ to, labelKey, Icon }) => {
            const active = isNavActive(to, pathname);
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted hover:bg-secondary hover:text-text"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <AccountMenu />
      </div>
    </header>
  );
}
