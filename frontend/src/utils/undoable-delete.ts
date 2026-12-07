import { toast } from "sonner";
import i18n from "../i18n";

export const UNDO_TOAST_DURATION_MS = 8000;

type UndoableDeleteOptions = {
  remove: () => Promise<unknown>;
  restore: () => Promise<unknown>;
  message: string;
  undoLabel: string;
  onRemoved?: () => void;
  onRestored?: () => void;
};

/**
 * Deletes immediately and offers an 8 s "Undo" toast instead of a confirmation.
 * Rejects if `remove` fails (the caller shows its own error); restore runs once.
 */
export async function undoableDelete({
  remove,
  restore,
  message,
  undoLabel,
  onRemoved,
  onRestored,
}: UndoableDeleteOptions): Promise<void> {
  await remove();
  onRemoved?.();

  let restored = false;
  toast(message, {
    duration: UNDO_TOAST_DURATION_MS,
    action: {
      label: undoLabel,
      onClick: () => {
        if (restored) return;
        restored = true;
        restore()
          .then(() => onRestored?.())
          .catch(() => toast.error(i18n.t("common.error")));
      },
    },
  });
}
