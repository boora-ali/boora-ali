import { levelToRating, ratingToLevel } from "./rating-level";

test("ratingToLevel buckets", () => {
  expect(ratingToLevel(4.99)).toBe("bad");
  expect(ratingToLevel(0)).toBe("bad");
  expect(ratingToLevel(5)).toBe("ok");
  expect(ratingToLevel(7.99)).toBe("ok");
  expect(ratingToLevel(8)).toBe("great");
  expect(ratingToLevel("9.00")).toBe("great");
  expect(ratingToLevel(null)).toBeNull();
  expect(ratingToLevel(undefined)).toBeNull();
  expect(ratingToLevel("abc")).toBeNull();
});

test("levelToRating maps to 3/6/9", () => {
  expect(levelToRating("bad")).toBe(3);
  expect(levelToRating("ok")).toBe(6);
  expect(levelToRating("great")).toBe(9);
  expect(levelToRating(null)).toBeNull();
});

import { ratingLabel } from "./rating-level";

describe("ratingLabel", () => {
  const t = (k: string) => `T:${k}`;
  test("maps to translated word", () => {
    expect(ratingLabel(t as never, 9)).toBe("T:rating.great");
    expect(ratingLabel(t as never, 6.5)).toBe("T:rating.ok");
    expect(ratingLabel(t as never, 2)).toBe("T:rating.bad");
  });
  test("null for empty", () => {
    expect(ratingLabel(t as never, null)).toBeNull();
  });
});
