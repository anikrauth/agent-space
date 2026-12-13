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
});
