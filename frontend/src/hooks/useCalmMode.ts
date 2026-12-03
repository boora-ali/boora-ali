import { useSyncExternalStore } from "react";

/** Device-local preference (spec: sensory-preferences). Never sent to the server. */
export const CALM_STORAGE_KEY = "boora:calm";

const listeners = new Set<() => void>();

function readStored(): boolean {
  try {
    return localStorage.getItem(CALM_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

let calm = readStored();

export function applyCalmMode(value: boolean) {
  if (value) {
    document.documentElement.setAttribute("data-calm", "");
  } else {
    document.documentElement.removeAttribute("data-calm");
  }
}

export function setCalmMode(value: boolean) {
  calm = value;
  try {
    if (value) localStorage.setItem(CALM_STORAGE_KEY, "1");
    else localStorage.removeItem(CALM_STORAGE_KEY);
  } catch {
    // storage unavailable (private mode): keep the in-memory value
  }
  applyCalmMode(value);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-read storage; used by tests and when another tab changes the value. */
export function syncCalmModeFromStorage() {
  setCalmMode(readStored());
}

if (typeof window !== "undefined") {
  applyCalmMode(calm);
  window.addEventListener("storage", (event) => {
    if (event.key === CALM_STORAGE_KEY) syncCalmModeFromStorage();
  });
}

export function useCalmMode() {
  const value = useSyncExternalStore(subscribe, () => calm, () => false);
  return { calm: value, setCalm: setCalmMode, toggle: () => setCalmMode(!calm) };
}
