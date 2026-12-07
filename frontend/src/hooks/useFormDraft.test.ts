import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAllDrafts, useFormDraft } from "./useFormDraft";

type Values = { name: string; file?: File | null };

function setup(enabled = true) {
  return renderHook(() => {
    const form = useForm<Values>({ defaultValues: { name: "" } });
    const draft = useFormDraft<Values>("place", form, { enabled });
    return { form, draft };
  });
}

const KEY = "draft:place";

describe("useFormDraft", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves after 500 ms of typing", () => {
    const { result } = setup();
    act(() => result.current.form.setValue("name", "Café", { shouldDirty: true }));
    act(() => void vi.advanceTimersByTime(499));
    expect(localStorage.getItem(KEY)).toBeNull();
    act(() => void vi.advanceTimersByTime(2));
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    expect(saved.v).toBe(1);
    expect(saved.values.name).toBe("Café");
    expect(typeof saved.savedAt).toBe("string");
  });

  it("does not save an untouched form", () => {
    setup();
    act(() => void vi.advanceTimersByTime(1000));
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("exposes pending without applying values until restore()", () => {
    const savedAt = new Date().toISOString();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt, values: { name: "Velho" } }));
    const { result } = setup();
    expect(result.current.draft.pending).toEqual({ savedAt });
    expect(result.current.form.getValues("name")).toBe("");
    act(() => void vi.advanceTimersByTime(1000));
    expect(JSON.parse(localStorage.getItem(KEY)!).values.name).toBe("Velho");
    act(() => result.current.draft.restore());
    expect(result.current.form.getValues("name")).toBe("Velho");
    expect(result.current.draft.pending).toBeNull();
  });

  it("discard() removes the key", () => {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), values: { name: "x" } }));
    const { result } = setup();
    act(() => result.current.draft.discard());
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(result.current.draft.pending).toBeNull();
  });

  it("drops drafts older than 7 days", () => {
    const old = new Date(Date.now() - 8 * 86400_000).toISOString();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt: old, values: { name: "x" } }));
    const { result } = setup();
    expect(result.current.draft.pending).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("ignores File values", () => {
    const { result } = setup();
    act(() => {
      result.current.form.setValue("name", "a", { shouldDirty: true });
      result.current.form.setValue("file", new File(["x"], "a.png"), { shouldDirty: true });
    });
    act(() => void vi.advanceTimersByTime(600));
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    expect(saved.values.name).toBe("a");
    expect(saved.values.file).toBeUndefined();
  });

  it("clear() removes the key", () => {
    const { result } = setup();
    act(() => result.current.form.setValue("name", "a", { shouldDirty: true }));
    act(() => void vi.advanceTimersByTime(600));
    act(() => result.current.draft.clear());
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("clear() wins over a pending debounced save until the form changes again", () => {
    const { result } = setup();
    act(() => result.current.form.setValue("name", "a", { shouldDirty: true }));
    act(() => void vi.advanceTimersByTime(200));
    act(() => result.current.draft.clear());
    act(() => void vi.advanceTimersByTime(600));
    expect(localStorage.getItem(KEY)).toBeNull();

    act(() => result.current.form.setValue("name", "ab", { shouldDirty: true }));
    act(() => void vi.advanceTimersByTime(600));
    expect(JSON.parse(localStorage.getItem(KEY)!).values.name).toBe("ab");
  });

  it("offers an existing draft when enabled turns true after mount", () => {
    const savedAt = new Date().toISOString();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt, values: { name: "Velho" } }));
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => {
        const form = useForm<Values>({ defaultValues: { name: "" } });
        const draft = useFormDraft<Values>("place", form, { enabled });
        return { form, draft };
      },
      { initialProps: { enabled: false } },
    );
    expect(result.current.draft.pending).toBeNull();
    rerender({ enabled: true });
    expect(result.current.draft.pending).toEqual({ savedAt });
  });

  it("does nothing when disabled", () => {
    const { result } = setup(false);
    act(() => result.current.form.setValue("name", "a", { shouldDirty: true }));
    act(() => void vi.advanceTimersByTime(600));
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("the first edit while a draft is pending starts fresh: banner hides and autosave resumes", () => {
    const savedAt = new Date(Date.now() - 60_000).toISOString();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt, values: { name: "Velho" } }));
    const { result } = setup();
    expect(result.current.draft.pending).toEqual({ savedAt });

    act(() => result.current.form.setValue("name", "Novo", { shouldDirty: true }));
    expect(result.current.draft.pending).toBeNull();
    // never restored silently
    expect(result.current.form.getValues("name")).toBe("Novo");

    act(() => void vi.advanceTimersByTime(600));
    expect(JSON.parse(localStorage.getItem(KEY)!).values.name).toBe("Novo");
  });

  it("never stores signed media URLs (keeps an explicit removal)", () => {
    type Media = { name: string; cover_photo?: string; items: { photo?: string }[] };
    const { result } = renderHook(() => {
      const form = useForm<Media>({ defaultValues: { name: "", items: [] } });
      const draft = useFormDraft<Media>("place", form);
      return { form, draft };
    });
    act(() => {
      result.current.form.setValue("name", "a", { shouldDirty: true });
      result.current.form.setValue("cover_photo", "https://x/media/a.jpg?sig=abc&exp=1", { shouldDirty: true });
      result.current.form.setValue(
        "items",
        [{ photo: "https://x/media/b.jpg?sig=def" }, { photo: "" }],
        { shouldDirty: true },
      );
    });
    act(() => void vi.advanceTimersByTime(600));
    const raw = localStorage.getItem(KEY)!;
    expect(raw).not.toContain("sig=");
    const saved = JSON.parse(raw);
    expect(saved.values.cover_photo).toBeUndefined();
    expect(saved.values.items[0].photo).toBeUndefined();
    expect(saved.values.items[1].photo).toBe("");
  });

  it("clearAllDrafts removes only draft:* keys", () => {
    localStorage.setItem("draft:a", "1");
    localStorage.setItem("draft:b", "2");
    localStorage.setItem("access", "tok");
    clearAllDrafts();
    expect(localStorage.getItem("draft:a")).toBeNull();
    expect(localStorage.getItem("draft:b")).toBeNull();
    expect(localStorage.getItem("access")).toBe("tok");
  });
});
