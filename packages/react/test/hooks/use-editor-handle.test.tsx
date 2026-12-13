import { isBlockId } from "@agentspace/core";
import { cleanup, waitFor } from "@testing-library/react";
import { $createParagraphNode, $createTextNode, $getRoot, type LexicalEditor } from "lexical";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import type { EditorHandle } from "../../src/editor/handle";
import { useEditorHandle } from "../../src/hooks/use-editor-handle";
import { connect, disconnectAll, docTexts, paragraphs, until } from "../helpers/client";
import { startTestServer } from "../helpers/server";
import { renderRoot } from "./harness";

let server: Awaited<ReturnType<typeof startTestServer>>;

beforeAll(async () => {
  server = await startTestServer({ seed: paragraphs("One", "Two") });
});

afterEach(() => {
  cleanup();
  disconnectAll();
});

afterAll(async () => {
  await server.close();
});

describe("useEditorHandle", () => {
  it("useEditorHandle scrollToBlock", async () => {
    let handle: EditorHandle | null = null;
    function Probe() {
      handle = useEditorHandle();
      return null;
    }
    renderRoot(
      <>
        <DocEditor.Content />
        <Probe />
      </>,
      { url: server.url, docId: "handle-1" },
    );
    expect(handle).toBeNull();
    await waitFor(() => expect(handle).not.toBeNull(), { timeout: 2000 });
    const [id] = handle!.getBlockIds();
    expect(isBlockId(id)).toBe(true);
    expect(handle!.scrollToBlock(id!)).toBe(true);
    expect(handle!.scrollToBlock("b_00000000")).toBe(false);
  });

  it("onReady fires once", async () => {
    const onReady = vi.fn();
    renderRoot(<DocEditor.Content />, { url: server.url, docId: "handle-2", onReady, strict: true });
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("onReady sees the synced blocks", async () => {
    let ids: string[] | undefined;
    renderRoot(<DocEditor.Content />, {
      url: server.url,
      docId: "handle-3",
      onReady: (handle) => {
        ids = handle.getBlockIds();
      },
    });
    await waitFor(() => expect(ids).toBeDefined(), { timeout: 2000 });
    expect(ids!.length).toBeGreaterThanOrEqual(2);
  });

  it("custom layout", async () => {
    const view = renderRoot(<DocEditor.Content />, { url: server.url, docId: "handle-4" });
    expect(view.container.querySelector('[role="toolbar"]')).toBeNull();
    const content = () => view.container.querySelector<HTMLElement>(".as-content")!;
    await waitFor(() => expect(content().getAttribute("contenteditable")).toBe("true"), {
      timeout: 2000,
    });
    const editor = (content() as unknown as { __lexicalEditor: LexicalEditor }).__lexicalEditor;
    editor.update(() => {
      $getRoot().append($createParagraphNode().append($createTextNode("Custom")));
    });
    const other = await connect(server.url, "handle-4");
    await until(async () => (await docTexts(other)).includes("Custom"));
  });
});
