/** Uniform chips (spec: screen-focus): one neutral style; only the active chip is primary. */
export const CHIP_BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const CHIP_ACTIVE = "border-primary bg-primary text-primary-foreground";
export const CHIP_INACTIVE = "border-border bg-surface text-text hover:bg-secondary";

export function chipClass(active: boolean) {
  return `${CHIP_BASE} ${active ? CHIP_ACTIVE : CHIP_INACTIVE}`;
}

/** Selected state for choice chips inside forms: outline, never coral fill (One Voice Rule). */
export const CHIP_SELECTED_OUTLINE = "border-primary bg-primary/10 text-primary";
