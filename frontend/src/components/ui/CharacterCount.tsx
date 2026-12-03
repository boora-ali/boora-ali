import { cn } from "@/lib/utils";

type Props = {
  value?: string | number | null;
  max: number;
  className?: string;
};

/** Hidden until 80% of the limit; muted until the limit is reached (spec: form-experience). */
const COUNTER_THRESHOLD = 0.8;

export function CharacterCount({ value, max, className }: Props) {
  const length = String(value ?? "").length;
  if (length < Math.ceil(max * COUNTER_THRESHOLD)) return null;

  return (
    <p
      className={cn(
        "text-right text-xs tabular-nums text-muted-foreground",
        length >= max && "font-medium text-destructive",
        className,
      )}
      aria-live="polite"
    >
      {length}/{max}
    </p>
  );
}
