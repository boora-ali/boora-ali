import { useEffect, useState } from "react";
import { useCalmMode } from "./useCalmMode";

const QUERY = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(QUERY).matches;
}

/** True when the OS asks for reduced motion OR calm mode is on. */
export function shouldReduceMotion(osPrefersReduced: boolean, calm: boolean): boolean {
  return osPrefersReduced || calm;
}

export function useReducedMotion(): boolean {
  const { calm } = useCalmMode();
  const [osReduced, setOsReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia(QUERY);
    const onChange = () => setOsReduced(media.matches);
    media.addEventListener?.("change", onChange);
    return () => media.removeEventListener?.("change", onChange);
  }, []);

  return shouldReduceMotion(osReduced, calm);
}

/** Non-hook check for imperative code (map fly-to, Lottie). */
export function isMotionReduced(): boolean {
  return shouldReduceMotion(
    prefersReducedMotion(),
    document.documentElement.hasAttribute("data-calm"),
  );
}
