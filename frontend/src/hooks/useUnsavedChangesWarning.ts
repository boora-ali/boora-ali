import { useEffect, useId } from "react";
import { useBeforeUnload } from "react-router";
import { useUnsavedChangesGuard } from "../contexts/unsaved-changes";

/**
 * Registers a dirty form with the in-app guard (Voltar, Cancelar, nav links) and keeps
 * the browser prompt for tab close / reload, where it cannot be replaced.
 */
export function useUnsavedChangesWarning(isDirty: boolean) {
  const id = useId();
  const { setDirty } = useUnsavedChangesGuard();

  useEffect(() => {
    setDirty(id, isDirty);
    return () => setDirty(id, false);
  }, [id, isDirty, setDirty]);

  useBeforeUnload((event) => {
    if (!isDirty) return;
    event.preventDefault();
    event.returnValue = "";
  });
}
