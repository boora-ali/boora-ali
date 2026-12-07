export type RatingLevelKey = "bad" | "ok" | "great";

export function ratingToLevel(n: number | string | null | undefined): RatingLevelKey | null {
  if (n === null || n === undefined || n === "") return null;
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return null;
  if (v < 5) return "bad";
  if (v < 8) return "ok";
  return "great";
}

const LEVEL_RATING: Record<RatingLevelKey, number> = { bad: 3, ok: 6, great: 9 };

export function levelToRating(l: RatingLevelKey | null): number | null {
  return l ? LEVEL_RATING[l] : null;
}

export function ratingLabel(t: (key: string) => string, n: number | string | null | undefined): string | null {
  const level = ratingToLevel(n);
  return level ? t(`rating.${level}`) : null;
}
