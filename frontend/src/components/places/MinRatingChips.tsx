import { useTranslation } from "react-i18next";
import { chipClass } from "../ui/chip-styles";

const OPTIONS = [
  { value: 5, labelKey: "filters.rating_ok_plus" },
  { value: 8, labelKey: "filters.rating_great_only" },
] as const;

interface Props {
  value: number | string | undefined;
  onChange: (v: number | "") => void;
}

/** Min-rating filter as two word chips; clicking the active chip clears it. */
export function MinRatingChips({ value, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-2">
      {OPTIONS.map((o) => {
        const active = Number(value) === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            className={`${chipClass(active)} min-h-11`}
            onClick={() => onChange(active ? "" : o.value)}
          >
            {t(o.labelKey)}
          </button>
        );
      })}
    </div>
  );
}
