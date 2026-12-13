import { act, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import { renderInRoot } from "../helpers/root";

afterEach(cleanup);

const openToolbar = () => {
  const view = renderInRoot(<DocEditor.Toolbar />);
  act(() => view.store().getState().setStatus({ state: "connected" }));
  return view;
};

const openBlockMenu = () => {
  const view = openToolbar();
  fireEvent.click(view.getByRole("button", { name: /^Block type/ }));
  expect(view.getByRole("listbox", { name: "Block type" })).toBeTruthy();
  return view;
};

const openPopover = () => {
  const view = openToolbar();
  act(() => view.store().getState().openLinkPopover("", "link"));
  expect(view.getByRole("dialog", { name: "Link URL" })).toBeTruthy();
  return view;
};

describe("block menu dismissal", () => {
  it("closes on Escape", () => {
    const view = openBlockMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(view.store().getState().blockMenuOpen).toBe(false);
    expect(view.queryByRole("listbox")).toBeNull();
  });

  it("closes on a click outside and stays open on a click inside", () => {
    const view = openBlockMenu();
    fireEvent.mouseDown(view.getByRole("listbox"));
    expect(view.store().getState().blockMenuOpen).toBe(true);
    fireEvent.mouseDown(document.body);
    expect(view.store().getState().blockMenuOpen).toBe(false);
  });
});

describe("link popover dismissal", () => {
  it("closes on Escape outside the input", () => {
    const view = openPopover();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(view.store().getState().linkPopover.open).toBe(false);
  });

  it("closes on a click outside and stays open on a click inside", () => {
    const view = openPopover();
    fireEvent.mouseDown(view.getByRole("textbox", { name: "Link URL" }));
    expect(view.store().getState().linkPopover.open).toBe(true);
    fireEvent.mouseDown(document.body);
    expect(view.store().getState().linkPopover.open).toBe(false);
    expect(view.queryByRole("dialog")).toBeNull();
  });
});
