import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { UnsavedChangesCtx, type UnsavedChangesApi } from "./unsaved-changes";

/**
 * In-app "leave without saving?" dialog (spec: form-experience). BrowserRouter has no
 * useBlocker, so in-app exits (Voltar, Cancelar, nav links) ask through requestLeave.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const dirtyIds = useRef(new Set<string>());
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);

  const setDirty = useCallback((id: string, dirty: boolean) => {
    if (dirty) dirtyIds.current.add(id);
    else dirtyIds.current.delete(id);
  }, []);

  const requestLeave = useCallback((leave: () => void) => {
    if (dirtyIds.current.size === 0) {
      leave();
      return;
    }
    setPendingLeave(() => leave);
  }, []);

  const api = useMemo<UnsavedChangesApi>(
    () => ({ setDirty, requestLeave, hasUnsavedChanges: () => dirtyIds.current.size > 0 }),
    [setDirty, requestLeave],
  );

  return (
    <UnsavedChangesCtx.Provider value={api}>
      {children}
      <ConfirmDialog
        open={pendingLeave !== null}
        onOpenChange={(open) => {
          if (!open) setPendingLeave(null);
        }}
        title={t("unsavedChanges.title")}
        description={t("unsavedChanges.description")}
        cancelLabel={t("unsavedChanges.keepEditing")}
        confirmLabel={t("unsavedChanges.leave")}
        onConfirm={() => {
          const leave = pendingLeave;
          dirtyIds.current.clear();
          setPendingLeave(null);
          leave?.();
        }}
      />
    </UnsavedChangesCtx.Provider>
  );
}
