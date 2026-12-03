import { createContext, useContext } from "react";

export type UnsavedChangesApi = {
  /** Register (or clear) a dirty form by id. */
  setDirty: (id: string, dirty: boolean) => void;
  /** Run `leave` now, or after the user confirms leaving unsaved changes. */
  requestLeave: (leave: () => void) => void;
  hasUnsavedChanges: () => boolean;
};

const passthrough: UnsavedChangesApi = {
  setDirty: () => {},
  requestLeave: (leave) => leave(),
  hasUnsavedChanges: () => false,
};

export const UnsavedChangesCtx = createContext<UnsavedChangesApi>(passthrough);

export function useUnsavedChangesGuard(): UnsavedChangesApi {
  return useContext(UnsavedChangesCtx);
}
