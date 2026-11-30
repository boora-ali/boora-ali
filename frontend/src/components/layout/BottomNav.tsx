import { Link, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { BookOpen, Compass, FolderKanban, User } from "lucide-react";

const NAV_ITEMS = [
  { to: "/descobrir", labelKey: "nav.discover", Icon: Compass },
  { to: "/places", labelKey: "nav.diary", Icon: BookOpen },
  { to: "/collections", labelKey: "nav.collections", Icon: FolderKanban },
  { to: "/account", labelKey: "nav.account", Icon: User },
] as const;

export function BottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-foreground bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, labelKey, Icon }) => {
          const active =
            to === "/places"
              ? pathname === "/places" || pathname.startsWith("/places/")
              : pathname === to || pathname.startsWith(`${to}/`);

          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 border-r-2 border-foreground/15 px-1 py-2 text-[11px] font-black uppercase tracking-wide last:border-r-0 transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-text hover:bg-background"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
