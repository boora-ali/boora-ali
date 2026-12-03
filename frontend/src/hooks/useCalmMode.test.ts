import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CALM_STORAGE_KEY, setCalmMode, syncCalmModeFromStorage, useCalmMode } from "./useCalmMode";
import { isMotionReduced, shouldReduceMotion, useReducedMotion } from "./useReducedMotion";

afterEach(() => {
  act(() => setCalmMode(false));
  localStorage.clear();
});

test("calm mode persists to localStorage and toggles html[data-calm]", () => {
  const { result } = renderHook(() => useCalmMode());
  expect(result.current.calm).toBe(false);

  act(() => result.current.setCalm(true));
  expect(result.current.calm).toBe(true);
  expect(localStorage.getItem(CALM_STORAGE_KEY)).toBe("1");
  expect(document.documentElement.hasAttribute("data-calm")).toBe(true);

  act(() => result.current.toggle());
  expect(localStorage.getItem(CALM_STORAGE_KEY)).toBeNull();
  expect(document.documentElement.hasAttribute("data-calm")).toBe(false);
});

test("a stored value is picked up (other tab / reload)", () => {
  localStorage.setItem(CALM_STORAGE_KEY, "1");
  act(() => syncCalmModeFromStorage());
  const { result } = renderHook(() => useCalmMode());
  expect(result.current.calm).toBe(true);
});

test.each([
  [false, false, false],
  [true, false, true],
  [false, true, true],
  [true, true, true],
])("shouldReduceMotion(os=%s, calm=%s) === %s", (os, calm, expected) => {
  expect(shouldReduceMotion(os, calm)).toBe(expected);
});

test("useReducedMotion and isMotionReduced follow calm mode", () => {
  const { result } = renderHook(() => useReducedMotion());
  expect(result.current).toBe(false);
  expect(isMotionReduced()).toBe(false);

  act(() => setCalmMode(true));
  expect(result.current).toBe(true);
  expect(isMotionReduced()).toBe(true);
});
