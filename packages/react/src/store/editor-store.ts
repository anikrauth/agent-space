import { createStore, type StoreApi } from "zustand/vanilla";
import type { EditorStore, LinkPopoverState, ToolbarState } from "./types";

const CLOSED_POPOVER: LinkPopoverState = { open: false, url: "", kind: "link" };

const INITIAL_TOOLBAR: ToolbarState = {
  block: "paragraph",
  formats: [],
  isLink: false,
  canUndo: false,
  canRedo: false,
};

export const selectEditable = (state: EditorStore): boolean =>
  !state.readOnly && state.status.state === "connected";

export function createEditorStore(readOnly = false): StoreApi<EditorStore> {
  return createStore<EditorStore>((set) => ({
    readOnly,
    status: { state: "connecting" },
    presence: [],
    title: "",
    ydoc: null,
    handle: null,
    toolbar: INITIAL_TOOLBAR,
    linkPopover: CLOSED_POPOVER,
    blockMenuOpen: false,
    setReadOnly: (readOnly) =>
      set((state) => {
        const next = { ...state, readOnly };
        return selectEditable(next) ? { readOnly } : { readOnly, blockMenuOpen: false };
      }),
    setStatus: (status) =>
      set((state) => {
        const next = { ...state, status };
        return selectEditable(next) ? { status } : { status, blockMenuOpen: false };
      }),
    setPresence: (presence) => set({ presence }),
    setTitle: (title) => set({ title }),
    setYdoc: (ydoc) => set({ ydoc }),
    setHandle: (handle) => set({ handle }),
    setToolbar: (toolbar) => set({ toolbar }),
    setLinkPopover: (linkPopover) => set({ linkPopover }),
    setBlockMenuOpen: (blockMenuOpen) => set({ blockMenuOpen }),
    closeBlockMenu: () => set({ blockMenuOpen: false }),
    openLinkPopover: (url, kind = "link") => set({ linkPopover: { open: true, url, kind } }),
    closeLinkPopover: () => set({ linkPopover: CLOSED_POPOVER }),
  }));
}
