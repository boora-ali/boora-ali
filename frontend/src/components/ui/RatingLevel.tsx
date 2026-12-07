import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { CHIP_BASE, CHIP_INACTIVE } from "./chip-styles";
import { levelToRating, ratingToLevel, type RatingLevelKey } from "@/utils/rating-level";

const LEVELS: RatingLevelKey[] = ["bad", "ok", "great"];
// Outline selection: only one coral-filled control per screen (One Voice Rule).
const SELECTED = "border-primary bg-primary/10 text-primary";

type Props = {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  name: string;
};

export function RatingLevel({ label, value, onChange, name }: Props) {
  const { t } = useTranslation();
  const current = ratingToLevel(value);
  const focusable = current ?? LEVELS[0];

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % LEVELS.length;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (index - 1 + LEVELS.length) % LEVELS.length;
    if (next === null) return;
    e.preventDefault();
    onChange(levelToRating(LEVELS[next]));
    const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {LEVELS.map((level, i) => {
        const selected = level === current;
        return (
          <button
            key={level}
            type="button"
            role="radio"
            name={name}
            aria-checked={selected}
            tabIndex={level === focusable ? 0 : -1}
            title={selected ? t("rating.clear") : undefined}
            onClick={() => onChange(selected ? null : levelToRating(level))}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`${CHIP_BASE} min-h-11 justify-center ${selected ? SELECTED : CHIP_INACTIVE}`}
          >
            {t(`rating.${level}`)}
          </button>
        );
      })}
    </div>
  );
}
