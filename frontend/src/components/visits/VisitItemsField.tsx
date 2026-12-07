import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VisitItemRow } from "./VisitItemRow";
import { emptyItemRow, newRowKey, toItemPayload, type ItemPayload, type VisitItemRowValue } from "../../schemas/visit";

type Props = {
  /** Current rows (watched); `getItems` must return the live value for async callbacks. */
  items: VisitItemRowValue[];
  getItems: () => VisitItemRowValue[];
  setItems: (next: VisitItemRowValue[]) => void;
  /** Untranslated validation key for the row's name, if any. */
  nameErrorAt: (index: number) => string | undefined;
  /**
   * Removing a row that already exists on the server. The row disappears at once; call
   * `restoreRow` (e.g. from an Undo toast) to put it back. Rejecting also puts it back.
   */
  onRemoveSavedItem?: (item: ItemPayload, restoreRow: () => void) => Promise<void>;
  allowPhoto?: boolean;
};

/** "What did you have?": inline rows, "+ another item", inline Undo for unsaved removals. */
export function VisitItemsField({ items, getItems, setItems, nameErrorAt, onRemoveSavedItem, allowPhoto }: Props) {
  const { t } = useTranslation();
  const headingId = useId();
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [removedRow, setRemovedRow] = useState<{ row: VisitItemRowValue; index: number } | null>(null);

  function updateRow(index: number, row: VisitItemRowValue) {
    setItems(getItems().map((current, i) => (i === index ? row : current)));
  }

  function addRow() {
    const row = emptyItemRow();
    setFocusKey(row.key);
    setItems([...getItems(), row]);
  }

  function insertRow(row: VisitItemRowValue, index: number) {
    const current = getItems();
    const at = Math.min(index, current.length);
    setItems([...current.slice(0, at), row, ...current.slice(at)]);
  }

  function removeRow(index: number) {
    const current = getItems();
    const row = current[index];
    setItems(current.filter((_, i) => i !== index));

    if (row.public_id && onRemoveSavedItem) {
      // Same key on restore would collide with nothing, but a fresh key keeps React state clean.
      const restoreRow = () => insertRow({ ...row, key: newRowKey() }, index);
      onRemoveSavedItem(toItemPayload(row), restoreRow).catch(() => {
        restoreRow();
        toast.error(t("visitForm.removeItemError"));
      });
      return;
    }
    setRemovedRow({ row, index });
  }

  function undoRemoveRow() {
    if (!removedRow) return;
    insertRow(removedRow.row, removedRow.index);
    setRemovedRow(null);
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-base font-semibold text-text">{t("visitForm.whatDidYouHave")}</h2>
      {items.map((row, index) => {
        const message = nameErrorAt(index);
        return (
          <VisitItemRow
            key={row.key}
            index={index}
            value={row}
            autoFocus={row.key === focusKey}
            allowPhoto={allowPhoto}
            nameError={message ? t(message) : undefined}
            onChange={(next) => updateRow(index, next)}
            onRemove={() => removeRow(index)}
          />
        );
      })}
      {removedRow && (
        <div role="status" className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 text-sm text-muted">
          <span>{t("visitItem.removed")}</span>
          <Button type="button" variant="ghost" className="min-h-11" onClick={undoRemoveRow}>
            {t("undo.action")}
          </Button>
        </div>
      )}
      <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={addRow}>
        {t("visitForm.addAnother")}
      </Button>
    </section>
  );
}
