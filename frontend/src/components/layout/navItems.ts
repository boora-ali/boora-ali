import { BookOpen, Compass, FolderKanban } from "lucide-react";

/** The three primary destinations, in fixed order (spec: app-navigation). */
export const PRIMARY_NAV_ITEMS = [
  { to: "/descobrir", labelKey: "nav.discover", Icon: Compass },
  { to: "/places", labelKey: "nav.diary", Icon: BookOpen },
  { to: "/collections", labelKey: "nav.collections", Icon: FolderKanban },
] as const;

export function isNavActive(to: string, pathname: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}
