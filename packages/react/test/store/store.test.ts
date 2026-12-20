import { describe, expect, it } from "vitest";
import { createEditorStore } from "../../src/store/editor-store";

describe("createEditorStore", () => {
  it("stores are independent", () => {
    const a = createEditorStore();
    const b = createEditorStore();
    a.getState().openLinkPopover("x");
    expect(a.getState().linkPopover).toEqual({ open: true, url: "x", kind: "link" });
    expect(b.getState().linkPopover).toEqual({ open: false, url: "", kind: "link" });
    expect(b.getState().linkPopover.kind).toBe("link");
    a.getState().openLinkPopover("y", "image");
    expect(a.getState().linkPopover.kind).toBe("image");
    a.getState().closeLinkPopover();
    expect(a.getState().linkPopover).toEqual({ open: false, url: "", kind: "link" });
  });

  it("closes the block menu when the editor stops being editable", () => {
    const store = createEditorStore();
    store.getState().setStatus({ state: "connected" });
    store.getState().setBlockMenuOpen(true);
    store.getState().setStatus({ state: "disconnected" });
    expect(store.getState().blockMenuOpen).toBe(false);
    store.getState().setStatus({ state: "connected" });
    expect(store.getState().blockMenuOpen).toBe(false);

    store.getState().setBlockMenuOpen(true);
    store.getState().setReadOnly(true);
    expect(store.getState().blockMenuOpen).toBe(false);
    store.getState().setReadOnly(false);
    expect(store.getState().blockMenuOpen).toBe(false);
  });
});
