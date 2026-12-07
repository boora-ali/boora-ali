import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { placesService } from "../../services/places.service";
import { useDebounce } from "../../hooks/useDebounce";
import type { Place } from "../../types/place";
import type { PickedPlace } from "../../schemas/quick-entry";

const SEARCH_DEBOUNCE_MS = 300;
const MAX_RESULTS = 6;

type Option = { kind: "place"; place: Place } | { kind: "create"; name: string };

type Props = {
  value: PickedPlace | null;
  onChange: (next: PickedPlace | null) => void;
  label: string;
  /** Already-translated validation message. */
  error?: string;
};

/**
 * Accessible combobox over the user's diary places. The last option creates a new
 * place from the typed text ("Create '{text}'"). No map: name only.
 */
export function PlacePicker({ value, onChange, label, error }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const errorId = `${id}-error`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [places, setPlaces] = useState<Place[]>([]);

  const term = query.trim();
  const debounced = useDebounce(term, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    if (!debounced) return;
    let cancelled = false;
    placesService
      .list({ search: debounced })
      .then((page) => { if (!cancelled) setPlaces(page.results.slice(0, MAX_RESULTS)); })
      .catch(() => { if (!cancelled) setPlaces([]); });
    return () => { cancelled = true; };
  }, [debounced]);

  // A chosen place shows its name; otherwise the text being typed.
  const text = value ? value.name : query;
  const options: Option[] = term
    ? [...places.map((place) => ({ kind: "place" as const, place })), { kind: "create", name: term }]
    : [];
  const expanded = open && options.length > 0;
  const activeIndex = active < options.length ? active : -1;

  function select(option: Option) {
    onChange(option.kind === "place" ? { public_id: option.place.public_id, name: option.place.name } : { name: option.name });
    setQuery("");
    setOpen(false);
    setActive(-1);
  }

  function onInputChange(next: string) {
    setQuery(next);
    if (value) onChange(null);
    setOpen(true);
    setActive(-1);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (options.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current) => {
        const from = current < options.length ? current : -1;
        if (from === -1) return step === 1 ? 0 : options.length - 1;
        return (from + step + options.length) % options.length;
      });
    } else if (e.key === "Enter" && expanded && activeIndex >= 0) {
      e.preventDefault();
      select(options[activeIndex]);
    } else if (e.key === "Escape" && expanded) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  const optionId = (index: number) => `${id}-option-${index}`;

  return (
    <div className="relative flex flex-col gap-1.5">
      <Label htmlFor={`${id}-input`}>{label}</Label>
      <Input
        id={`${id}-input`}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-required="true"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        autoComplete="off"
        maxLength={200}
        className="min-h-11"
        value={text}
        onChange={(e) => onInputChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!expanded}
        className="absolute top-full z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-border bg-surface py-1"
      >
        {expanded &&
          options.map((option, index) => (
            <li
              key={option.kind === "place" ? option.place.public_id : "create"}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              // Keep focus in the input so blur does not close the list before the click lands.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(option)}
              className={`flex min-h-11 cursor-pointer flex-col justify-center px-3 py-1 text-sm text-text ${
                index === activeIndex ? "bg-secondary" : "hover:bg-secondary/60"
              }`}
            >
              {option.kind === "place" ? (
                <>
                  <span className="font-medium">{option.place.name}</span>
                  {option.place.address && <span className="text-xs text-muted">{option.place.address}</span>}
                </>
              ) : (
                <span>{t("quickEntry.create", { name: option.name })}</span>
              )}
            </li>
          ))}
      </ul>
      {value && !value.public_id && <p className="text-xs text-muted">{t("quickEntry.newPlace")}</p>}
      {error && <p id={errorId} className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
