import { useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type SearchableOption = { value: string; label: string };

type Props = {
  options: SearchableOption[];
  value: string[];
  onChange: (value: string[]) => void;
  label: string;
  placeholder?: string;
  /** Allow picking more than one option. */
  multiple?: boolean;
  id?: string;
};

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Searchable list for choice sets with more than 8 options (spec: form-experience).
 * Built from Popover + input + role="listbox"; no extra dependency.
 */
export function SearchableSelect({
  options,
  value,
  onChange,
  label,
  placeholder,
  multiple = false,
  id,
}: Props) {
  const { t } = useTranslation();
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const listId = `${baseId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return q ? options.filter((option) => normalize(option.label).includes(q)) : options;
  }, [options, query]);

  const selected = options.filter((option) => value.includes(option.value));

  function toggle(optionValue: string) {
    if (multiple) {
      onChange(
        value.includes(optionValue)
          ? value.filter((v) => v !== optionValue)
          : [...value, optionValue],
      );
    } else {
      onChange(value.includes(optionValue) ? [] : [optionValue]);
      setOpen(false);
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[active];
      if (option) toggle(option.value);
    }
  }

  const triggerText =
    selected.length === 0
      ? placeholder ?? t("searchableSelect.placeholder")
      : selected.length === 1
        ? selected[0].label
        : t("searchableSelect.selectedCount", { count: selected.length });

  return (
    <div className="flex flex-col gap-2">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setQuery("");
            setActive(0);
          }
        }}
      >
        <PopoverTrigger asChild>
          <button
            id={baseId}
            type="button"
            aria-label={label}
            aria-haspopup="listbox"
            aria-expanded={open}
            className={cn(
              "flex h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-surface px-3 text-left text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selected.length === 0 && "text-muted-foreground",
            )}
          >
            <span className="truncate">{triggerText}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] p-2"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-label={t("searchableSelect.search", { label })}
            aria-controls={listId}
            aria-expanded="true"
            aria-activedescendant={filtered[active] ? `${listId}-${filtered[active].value}` : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("searchableSelect.searchPlaceholder")}
            className="mb-2 h-10 w-full rounded-md border border-input bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
          />
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable={multiple || undefined}
            className="max-h-64 overflow-y-auto"
          >
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted">{t("searchableSelect.empty")}</li>
            )}
            {filtered.map((option, index) => {
              const isSelected = value.includes(option.value);
              return (
                <li
                  key={option.value}
                  id={`${listId}-${option.value}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => toggle(option.value)}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm text-text",
                    index === active && "bg-secondary",
                  )}
                >
                  {option.label}
                  {isSelected && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>

      {multiple && selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("searchableSelect.selected")}>
          {selected.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                onClick={() => toggle(option.value)}
                aria-label={t("searchableSelect.remove", { label: option.label })}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-3 py-1 text-sm text-text hover:bg-secondary/70 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {option.label}
                <X className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
