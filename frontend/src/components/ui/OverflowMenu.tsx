import type { ComponentType, ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export type OverflowMenuItem = {
  label: string;
  onSelect: () => void;
  icon?: ComponentType<{ className?: string }>;
  destructive?: boolean;
  disabled?: boolean;
};

type OverflowMenuProps = {
  items: OverflowMenuItem[];
  /** Accessible label for the trigger, e.g. "Mais ações para Casa monsenhor". */
  label?: string;
  trigger?: ReactNode;
  align?: "start" | "end";
};

/**
 * Single "⋯" menu that holds every secondary action of a screen or row.
 * Destructive items are always rendered last, after a separator.
 */
export function OverflowMenu({ items, label, trigger, align = "end" }: OverflowMenuProps) {
  const { t } = useTranslation();
  const regular = items.filter((item) => !item.destructive);
  const destructive = items.filter((item) => item.destructive);

  const renderItem = (item: OverflowMenuItem) => {
    const Icon = item.icon;
    return (
      <DropdownMenuItem
        key={item.label}
        disabled={item.disabled}
        onSelect={item.onSelect}
        className={item.destructive ? "text-destructive focus:text-destructive" : undefined}
      >
        {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
        {item.label}
      </DropdownMenuItem>
    );
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="icon" aria-label={label ?? t("common.moreActions")}>
            <MoreHorizontal aria-hidden="true" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-48">
        {regular.map(renderItem)}
        {regular.length > 0 && destructive.length > 0 && <DropdownMenuSeparator />}
        {destructive.map(renderItem)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
