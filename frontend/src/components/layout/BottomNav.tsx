import { useLocation } from "react-router";
import { GuardedLink as Link } from "./GuardedLink";
import { useTranslation } from "react-i18next";
import { PRIMARY_NAV_ITEMS, isNavActive } from "./navItems";

export function BottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label={t("nav.mobile")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-3">
        {PRIMARY_NAV_ITEMS.map(({ to, labelKey, Icon }) => {
          const active = isNavActive(to, pathname);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                active ? "text-primary" : "text-muted"
              }`}
            >
              <span
                className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-primary/10" : ""}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>{t(labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
