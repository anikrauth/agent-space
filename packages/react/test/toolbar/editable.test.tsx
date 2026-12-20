import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import { insertHorizontalRule, insertImage } from "../../src/toolbar/commands";
import { disconnectAll, paragraphs } from "../helpers/client";
import { ready, selectWord } from "../helpers/editing";
import { renderEditor, USER } from "../helpers/render";
import { startTestServer } from "../helpers/server";

afterEach(() => {
  cleanup();
  disconnectAll();
});

describe("toolbar respects editability", () => {
  it("Root readOnly with a composed Toolbar renders no toolbar", async () => {
    const server = await startTestServer({ seed: paragraphs("Hello") });
    const view = render(
      <AgentspaceProvider serverUrl={server.url} getToken={() => Promise.resolve("ed1")}>
        <DocEditor.Root docId="editable-readonly" user={USER} readOnly>
          <DocEditor.Toolbar />
          <DocEditor.Content />
        </DocEditor.Root>
      </AgentspaceProvider>,
    );
    await waitFor(() => expect(view.container.textContent).toContain("Hello"), { timeout: 2000 });
    expect(view.queryByRole("toolbar")).toBeNull();
    cleanup();
    await server.close();
  });

  it("does not change the document when HR is clicked while disconnected", async () => {
    const server = await startTestServer({ seed: paragraphs("Hello") });
    const view = renderEditor(server.url, { docId: "editable-offline" });
    await ready(view);
    selectWord(view.editor());
    await server.close();
    await waitFor(() => expect(view.sink.status?.state).toBe("disconnected"), { timeout: 3000 });
    const before = JSON.stringify(view.editor().getEditorState().toJSON());

    const hr = view.getByRole("button", { name: "Horizontal rule" }) as HTMLButtonElement;
    expect(hr.disabled).toBe(true);
    fireEvent.click(hr);
    insertHorizontalRule(view.editor());
    insertImage(view.editor(), { src: "https://x.test/a.png", alt: "" });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(view.content().querySelector("hr, img")).toBeNull();
    expect(JSON.stringify(view.editor().getEditorState().toJSON())).toBe(before);
    expect((view.getByRole("button", { name: "Bold" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("block menu does not reopen after reconnect", async () => {
    const server = await startTestServer({ seed: paragraphs("Hello") });
    const view = renderEditor(server.url, { docId: "editable-menu-reconnect" });
    await ready(view);
    fireEvent.click(view.getByRole("button", { name: /Block type/ }));
    expect(view.queryByRole("listbox")).not.toBeNull();

    act(() => view.sink.store!.getState().setStatus({ state: "disconnected" }));
    expect(view.queryByRole("listbox")).toBeNull();
    act(() => view.sink.store!.getState().setStatus({ state: "connected" }));
    expect(view.queryByRole("listbox")).toBeNull();
    cleanup();
    await server.close();
  });
});
