import { beforeEach, expect, test, vi } from "vitest";
import { toast } from "sonner";
import { undoableDelete } from "./undoable-delete";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

beforeEach(() => {
  vi.clearAllMocks();
});

function lastAction() {
  const [, options] = (toast as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
  return options as { duration: number; action: { label: string; onClick: () => void } };
}

test("removes, notifies and shows an 8s undo toast", async () => {
  const remove = vi.fn().mockResolvedValue(undefined);
  const onRemoved = vi.fn();

  await undoableDelete({
    remove,
    restore: vi.fn(),
    message: "Visita excluída",
    undoLabel: "Desfazer",
    onRemoved,
  });

  expect(remove).toHaveBeenCalledTimes(1);
  expect(onRemoved).toHaveBeenCalledTimes(1);
  expect(toast).toHaveBeenCalledWith(
    "Visita excluída",
    expect.objectContaining({ duration: 8000 }),
  );
  expect(lastAction().action.label).toBe("Desfazer");
});

test("clicking undo twice restores only once", async () => {
  const restore = vi.fn().mockResolvedValue(undefined);
  const onRestored = vi.fn();
  await undoableDelete({
    remove: vi.fn().mockResolvedValue(undefined),
    restore,
    message: "m",
    undoLabel: "Desfazer",
    onRestored,
  });

  const { action } = lastAction();
  action.onClick();
  action.onClick();
  await vi.waitFor(() => expect(onRestored).toHaveBeenCalledTimes(1));

  expect(restore).toHaveBeenCalledTimes(1);
});

test("restore failure shows an error toast", async () => {
  await undoableDelete({
    remove: vi.fn().mockResolvedValue(undefined),
    restore: vi.fn().mockRejectedValue(new Error("x")),
    message: "m",
    undoLabel: "Desfazer",
  });

  lastAction().action.onClick();
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
});

test("remove failure propagates and shows no toast", async () => {
  await expect(
    undoableDelete({
      remove: vi.fn().mockRejectedValue(new Error("x")),
      restore: vi.fn(),
      message: "m",
      undoLabel: "Desfazer",
    }),
  ).rejects.toThrow();
  expect(toast).not.toHaveBeenCalled();
});
