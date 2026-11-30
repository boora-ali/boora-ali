import { useTranslation } from "react-i18next";

interface LabelChipsProps {
  selected: string[];
  friendsSupported: boolean;
  onToggle: (label: string) => void;
}

interface ChipDef {
  id: string;
  i18nKey: string;
}

const BASE_CHIPS: ChipDef[] = [
  { id: "open_now", i18nKey: "discovery.labels.open_now" },
  { id: "your_kind", i18nKey: "discovery.labels.your_kind" },
  { id: "vegan", i18nKey: "discovery.labels.vegan" },
  { id: "friends", i18nKey: "discovery.labels.friends" },
  { id: "cuisine:meat", i18nKey: "discovery.labels.cuisine_meat" },
  { id: "cuisine:pizza", i18nKey: "discovery.labels.cuisine_pizza" },
  { id: "cuisine:burger", i18nKey: "discovery.labels.cuisine_burger" },
  { id: "cuisine:japanese", i18nKey: "discovery.labels.cuisine_japanese" },
  { id: "cuisine:cafe", i18nKey: "discovery.labels.cuisine_cafe" },
  { id: "cuisine:bar", i18nKey: "discovery.labels.cuisine_bar" },
];

export function LabelChips({
  selected,
  friendsSupported,
  onToggle,
}: LabelChipsProps) {
  const { t } = useTranslation();
  const chips = BASE_CHIPS.filter(
    (chip) => chip.id !== "friends" || friendsSupported,
  );

  return (
    <div
      role="group"
      aria-label={t("discovery.title")}
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {chips.map((chip) => {
        const active = selected.includes(chip.id);
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(chip.id)}
            className={`shrink-0 border-[3px] px-3 py-1.5 text-xs font-black uppercase tracking-wide transition ${
              active
                ? "border-foreground bg-primary text-primary-foreground shadow-[3px_3px_0_var(--color-shadow)]"
                : "border-foreground bg-surface text-text hover:bg-background"
            }`}
          >
            {t(chip.i18nKey)}
          </button>
        );
      })}
    </div>
  );
}
