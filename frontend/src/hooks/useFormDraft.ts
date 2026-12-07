import { useCallback, useEffect, useRef, useState } from "react";
import { useWatch, type FieldValues, type UseFormReturn } from "react-hook-form";
import { useDebounce } from "./useDebounce";

const PREFIX = "draft:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const DEBOUNCE_MS = 500;

type StoredDraft = { v: 1; savedAt: string; values: Record<string, unknown> };

const isBinary = (value: unknown) =>
  (typeof File !== "undefined" && value instanceof File) ||
  (typeof Blob !== "undefined" && value instanceof Blob);

// Saved media come back as short-lived HMAC-signed URLs: never persist them.
// "" (explicit removal) is kept.
const MEDIA_FIELDS = new Set(["photo", "cover_photo", "profile_photo"]);
const isSignedMedia = (key: string, value: unknown) =>
  MEDIA_FIELDS.has(key) && typeof value === "string" && value !== "";

const serialize = (values: unknown) =>
  JSON.stringify(values, (k, v) => (isBinary(v) || isSignedMedia(k, v) ? undefined : v)) ?? "null";

function readDraft(storageKey: string): StoredDraft | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft;
    const age = Date.now() - new Date(parsed.savedAt).getTime();
    if (parsed.v !== 1 || !parsed.values || !(age <= MAX_AGE_MS)) {
      localStorage.removeItem(storageKey);
      return null;
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable */
    }
    return null;
  }
}

/** Removes every `draft:*` key (logout on shared devices). Touches nothing else. */
export function clearAllDrafts(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

/**
 * Autosaves form values to localStorage and offers them back explicitly.
 * Never applies a stored draft on its own: call `restore()` from the banner.
 */
export function useFormDraft<T extends FieldValues>(
  key: string,
  form: UseFormReturn<T>,
  opts: { enabled?: boolean } = {},
) {
  const enabled = opts.enabled ?? true;
  const storageKey = PREFIX + key;
  const readTarget = enabled ? storageKey : null;
  const [stored, setStored] = useState<StoredDraft | null>(() =>
    readTarget ? readDraft(readTarget) : null,
  );
  // Re-read when `enabled` flips on later (edit forms waiting for data) or the key changes.
  // Adjusting state during render (React-sanctioned) instead of a synchronous setState in an effect.
  const [readFor, setReadFor] = useState(readTarget);
  if (readFor !== readTarget) {
    setReadFor(readTarget);
    setStored(readTarget ? readDraft(readTarget) : null);
  }
  const storedRef = useRef(stored);
  storedRef.current = stored;

  const values = useWatch({ control: form.control });
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const debounced = useDebounce(values, DEBOUNCE_MS);
  const isDirty = form.formState.isDirty;
  // Typing while the "continue draft?" banner is up means "start fresh": hide the offer
  // (the stored draft is never applied) and let autosave overwrite it.
  // Adjusting state during render instead of a synchronous setState in an effect.
  if (stored && isDirty) setStored(null);
  // Snapshot of the values at the moment of clear(): a debounced save carrying the same
  // values must not resurrect the draft; any later change resumes autosave.
  const clearedSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !isDirty || storedRef.current) return;
    const serialized = serialize(debounced);
    if (clearedSnapshotRef.current !== null) {
      if (serialized === clearedSnapshotRef.current) return;
      clearedSnapshotRef.current = null;
    }
    try {
      const draft: StoredDraft = {
        v: 1,
        savedAt: new Date().toISOString(),
        values: JSON.parse(serialized),
      };
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* quota or storage unavailable: drafts are best effort */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const remove = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable */
    }
  }, [storageKey]);

  const restore = useCallback(() => {
    const draft = storedRef.current;
    if (!draft) return;
    form.reset(draft.values as never, { keepDefaultValues: true });
    setStored(null);
  }, [form]);

  const discard = useCallback(() => {
    remove();
    setStored(null);
  }, [remove]);

  const clear = useCallback(() => {
    clearedSnapshotRef.current = serialize(valuesRef.current);
    remove();
    setStored(null);
  }, [remove]);

  return {
    pending: stored ? { savedAt: stored.savedAt } : null,
    restore,
    discard,
    clear,
  };
}
