import { createContext, useContext } from "react";
import { useStore, type StoreApi } from "zustand";
import type { EditorStore } from "./types";

export const EditorStoreContext = createContext<StoreApi<EditorStore> | null>(null);

export function useEditorStore<T>(selector: (state: EditorStore) => T): T {
  const store = useContext(EditorStoreContext);
  if (!store) throw new Error("useEditorStore must be used within a DocEditor.Root");
  return useStore(store, selector);
}
