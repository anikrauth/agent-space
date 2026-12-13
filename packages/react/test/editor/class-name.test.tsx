import { act, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import { PresenceList } from "../../src/presence/presence-list";
import { LinkPopover } from "../../src/toolbar/link-popover";
import { renderInRoot } from "../helpers/root";

afterEach(cleanup);

describe("className", () => {
  it("DocEditor.Content merges it onto the content editable", () => {
    const view = renderInRoot(<DocEditor.Content className="mine" />);
    const content = view.container.querySelector(".as-content")!;
    expect(content.classList.contains("mine")).toBe(true);
  });

  it("DocEditor.Toolbar merges it onto the toolbar", () => {
    const view = renderInRoot(<DocEditor.Toolbar className="mine" />);
    const toolbar = view.getByRole("toolbar", { name: "Formatting" });
    expect(toolbar.className).toBe("as-toolbar mine");
  });

  it("PresenceList merges it onto the list", () => {
    const view = renderInRoot(<PresenceList className="mine" />);
    const list = view.getByRole("list", { name: "Collaborators" });
    expect(list.className).toBe("as-presence mine");
  });

  it("LinkPopover merges it onto the dialog", () => {
    const view = renderInRoot(<LinkPopover className="mine" />);
    act(() => view.store().getState().openLinkPopover("", "link"));
    const dialog = view.container.querySelector(".as-link-popover.mine")!;
    expect(dialog.getAttribute("role")).toBe("dialog");
  });
});
