import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { CHIP_BASE, CHIP_INACTIVE, CHIP_SELECTED_OUTLINE } from "./chip-styles";

type Props = {
  label: string;
  value: boolean | null;
  onChange: (v: boolean | null) => void;
};

const OPTIONS = [true, false] as const;

/** Yes / No radiogroup that starts empty; tapping the selected option clears it. */
export function YesNoChoice({ label, value, onChange }: Props) {
  const { t } = useTranslation();
  const focusable = value ?? true;

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, option: boolean) {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = !option;
    onChange(next);
    const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[next ? 0 : 1]?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-text" aria-hidden="true">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {OPTIONS.map((option) => {
          const selected = value === option;
          return (
            <button
              key={String(option)}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={option === focusable ? 0 : -1}
              onClick={() => onChange(selected ? null : option)}
              onKeyDown={(e) => onKeyDown(e, option)}
              className={`${CHIP_BASE} min-h-11 justify-center ${selected ? CHIP_SELECTED_OUTLINE : CHIP_INACTIVE}`}
            >
              {option ? t("common.yes") : t("common.no")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
