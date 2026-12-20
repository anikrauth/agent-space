import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { $createParagraphNode, $createTextNode, $getRoot } from "lexical";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import { formatShortcut } from "../../src/toolbar/format-shortcut";
import { FORMAT_BUTTONS } from "../../src/toolbar/options";
import { disconnectAll, paragraphs } from "../helpers/client";
import { ready, selectWord } from "../helpers/editing";
import { renderEditor, USER } from "../helpers/render";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;
const nextDoc = () => `toolbar-${++n}`;

beforeAll(async () => {
  server = await startTestServer({ seed: paragraphs("Hello") });
});

afterEach(() => {
  cleanup();
  disconnectAll();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await server.close();
});

const open = async () => {
  const view = renderEditor(server.url, { docId: nextDoc() });
  await ready(view);
  selectWord(view.editor());
  return view;
};

describe("Toolbar", () => {
  it("tooltips only advertise bound shortcuts, formatted per platform", async () => {
    const platform = vi.spyOn(navigator, "platform", "get");
    platform.mockReturnValue("MacIntel");
    const mac = await open();
    expect(mac.getByRole("button", { name: "Bold" }).getAttribute("title")).toBe("Bold (⌘B)");
    expect(mac.getByRole("button", { name: "Inline code" }).getAttribute("title")).toBe("Inline code");
    cleanup();
    platform.mockReturnValue("Win32");
    const other = await open();
    expect(other.getByRole("button", { name: "Bold" }).getAttribute("title")).toBe("Bold (Ctrl+B)");
    expect(other.getByRole("button", { name: "Highlight" }).getAttribute("title")).toBe("Highlight");
  });

  it("formats shortcut chords", () => {
    expect(formatShortcut("mod+shift+7", true)).toBe("⌘⇧7");
    expect(formatShortcut("mod+alt+1", false)).toBe("Ctrl+Alt+1");
  });

  it("toolbar buttons are data-driven", async () => {
    const view = await open();
    const toggles = Array.from(view.container.querySelectorAll("[role=toolbar] button[aria-pressed]"));
    expect(toggles.map((b) => b.getAttribute("aria-label"))).toEqual(
      FORMAT_BUTTONS.map((b) => b.label),
    );
    expect(view.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
  });

  it("bold toggle", async () => {
    const view = await open();
    const bold = view.getByRole("button", { name: "Bold" });
    expect(bold.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(bold);
    await waitFor(() => expect(view.content().querySelector("strong, .as-text-bold")).not.toBeNull());
    await waitFor(() => expect(bold.getAttribute("aria-pressed")).toBe("true"));
  });

  it("block menu sets h2 and list", async () => {
    const view = await open();
    const choose = (name: string) => {
      fireEvent.click(view.getByRole("button", { name: /^Block type/ }));
      fireEvent.click(view.getByRole("option", { name }));
    };
    choose("Heading 2");
    await waitFor(() => expect(view.content().querySelector("h2")).not.toBeNull());
    choose("Numbered list");
    await waitFor(() => expect(view.content().querySelector("ol > li")).not.toBeNull());
    expect(view.content().querySelector("h2")).toBeNull();
    expect(view.sink.store!.getState().blockMenuOpen).toBe(false);
  });

  it("insert actions", async () => {
    const view = await open();
    fireEvent.click(view.getByRole("button", { name: "Horizontal rule" }));
    await waitFor(() => expect(view.content().querySelector("hr")).not.toBeNull());

    fireEvent.click(view.getByRole("button", { name: "Table" }));
    await waitFor(() => expect(view.content().querySelector("table")).not.toBeNull());
    const rows = Array.from(view.content().querySelectorAll("tr"));
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.querySelectorAll("td, th").length === 3)).toBe(true);

    selectWord(view.editor());
    fireEvent.click(view.getByRole("button", { name: "Image" }));
    expect(view.sink.store!.getState().linkPopover).toMatchObject({ open: true, kind: "image" });
    fireEvent.change(view.getByRole("textbox", { name: "Image URL" }), {
      target: { value: "https://x.test/a.png" },
    });
    fireEvent.keyDown(view.getByRole("textbox", { name: "Image URL" }), { key: "Enter" });
    await waitFor(() =>
      expect(view.content().querySelector('img[src="https://x.test/a.png"]')).not.toBeNull(),
    );
    expect(view.sink.store!.getState().linkPopover.open).toBe(false);
  });

  it("toolbar renders no collaborator list", async () => {
    const view = await open();
    const toolbar = view.getByRole("toolbar", { name: "Formatting" });
    expect(within(toolbar).queryByRole("list", { name: "Collaborators" })).toBeNull();
  });

  it("undo button disabled initially, enabled after typing", async () => {
    const view = await open();
    const undo = view.getByRole("button", { name: "Undo" }) as HTMLButtonElement;
    expect(undo.disabled).toBe(true);
    view.editor().update(() => {
      $getRoot().append($createParagraphNode().append($createTextNode("typed")));
    });
    await waitFor(() => expect(undo.disabled).toBe(false));
  });

  it("toolbar hidden when readOnly or none", async () => {
    const ui = (props: { readOnly?: boolean; toolbar?: "none" }) => (
      <AgentspaceProvider serverUrl={server.url} getToken={() => Promise.resolve("ed1")}>
        <DocEditor docId={nextDoc()} user={USER} {...props} />
      </AgentspaceProvider>
    );
    const readOnly = render(ui({ readOnly: true }));
    await waitFor(() => expect(readOnly.container.textContent).toContain("Hello"), { timeout: 2000 });
    expect(readOnly.queryByRole("toolbar")).toBeNull();
    readOnly.unmount();
    const none = render(ui({ toolbar: "none" }));
    await waitFor(() => expect(none.container.textContent).toContain("Hello"), { timeout: 2000 });
    expect(none.queryByRole("toolbar")).toBeNull();
    cleanup();
    const full = render(ui({}));
    expect(full.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
  });
});
