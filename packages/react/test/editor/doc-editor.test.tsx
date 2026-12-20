import { editDoc, isBlockId } from "@agentspace/core";
import { cleanup, render, waitFor } from "@testing-library/react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createParagraphNode, $createTextNode, $getRoot } from "lexical";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DocEditor } from "../../src/editor/doc-editor";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import { connect, disconnectAll, docTexts, paragraphs, until } from "../helpers/client";
import { renderEditor, USER } from "../helpers/render";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;
const nextDoc = () => `doc-${++n}`;

beforeAll(async () => {
  server = await startTestServer({ seed: paragraphs("Hello") });
});

afterEach(() => {
  cleanup();
  disconnectAll();
});

afterAll(async () => {
  await server.close();
});

function EditableProbe({ seen }: { seen: boolean[] }) {
  const [editor] = useLexicalComposerContext();
  seen.push(editor.isEditable());
  return null;
}

const appendParagraph = (value: string) => () => {
  $getRoot().append($createParagraphNode().append($createTextNode(value)));
};

describe("DocEditor", () => {
  it("shows seeded content", async () => {
    const view = renderEditor(server.url, { docId: nextDoc() });
    await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    expect(view.container.querySelector("section.as-editor")).not.toBeNull();
    expect(view.content().getAttribute("aria-label")).toBe("Document");
  });

  it("server edit appears", async () => {
    const docId = nextDoc();
    const view = renderEditor(server.url, { docId });
    await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });
    const agent = await connect(server.url, docId);
    await editDoc(agent, appendParagraph("From agent"));
    await waitFor(() => expect(view.content().textContent).toContain("From agent"), {
      timeout: 2000,
    });
  });

  it("local typing reaches server", async () => {
    const docId = nextDoc();
    const view = renderEditor(server.url, { docId });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });
    view.editor().update(appendParagraph("Typed locally"));
    const other = await connect(server.url, docId);
    await until(async () => (await docTexts(other)).includes("Typed locally"));
  });

  it("blocks get ids", async () => {
    const view = renderEditor(server.url, { docId: nextDoc() });
    await waitFor(() => expect(view.sink.handle).toBeDefined(), { timeout: 2000 });
    await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });
    view.editor().update(() => {
      for (const value of ["one", "two", "three"]) appendParagraph(value)();
    });
    await waitFor(() => expect(view.sink.handle!.getBlockIds()).toHaveLength(4));
    const ids = view.sink.handle!.getBlockIds();
    expect(ids.every(isBlockId)).toBe(true);
    expect(new Set(ids).size).toBe(4);
    expect(view.sink.handle!.scrollToBlock(ids[0]!)).toBe(true);
    expect(view.sink.handle!.scrollToBlock("b_00000000")).toBe(false);
  });

  it("readOnly is not editable", async () => {
    const { container } = render(
      <AgentspaceProvider serverUrl={server.url} getToken={() => Promise.resolve("ed1")}>
        <DocEditor docId={nextDoc()} user={USER} readOnly />
      </AgentspaceProvider>,
    );
    const content = () => container.querySelector(".as-content")!;
    await waitFor(() => expect(content().textContent).toContain("Hello"), { timeout: 2000 });
    expect(content().getAttribute("contenteditable")).toBe("false");
  });

  it("is editable once connected", async () => {
    const view = renderEditor(server.url, { docId: nextDoc() });
    await waitFor(() => expect(view.content().getAttribute("contenteditable")).toBe("true"), {
      timeout: 2000,
    });
  });

  it("rejected token", async () => {
    const view = renderEditor(server.url, { docId: nextDoc(), token: "bad" });
    await waitFor(() => expect(view.sink.status).toEqual({ state: "rejected", code: 4401 }), {
      timeout: 2000,
    });
    expect(view.content().getAttribute("contenteditable")).toBe("false");
  });

  it("getToken rejection becomes rejected 4401", async () => {
    const view = renderEditor(server.url, {
      docId: nextDoc(),
      getToken: () => Promise.reject(new Error("no session")),
    });
    await waitFor(() => expect(view.sink.status).toEqual({ state: "rejected", code: 4401 }));
    expect(view.content().getAttribute("contenteditable")).toBe("false");
  });

  it("DocEditor shows one collaborator list with and without the toolbar", () => {
    for (const toolbar of ["default", "none"] as const) {
      const view = render(
        <AgentspaceProvider serverUrl={server.url} getToken={() => Promise.resolve("ed1")}>
          <DocEditor docId={nextDoc()} user={USER} toolbar={toolbar} />
        </AgentspaceProvider>,
      );
      const lists = view.getAllByRole("list", { name: "Collaborators" });
      expect(lists).toHaveLength(1);
      expect(lists[0]!.classList.contains("as-presence-row")).toBe(true);
      cleanup();
    }
  });

  it("headless presence list does not use the DocEditor row class", () => {
    const view = renderEditor(server.url, { docId: nextDoc() });
    const list = view.getByRole("list", { name: "Collaborators" });
    expect(list.classList.contains("as-presence-row")).toBe(false);
  });

  it("starts not editable before the first sync", () => {
    const seen: boolean[] = [];
    render(
      <AgentspaceProvider serverUrl={server.url} getToken={() => new Promise(() => undefined)}>
        <DocEditor.Root docId={nextDoc()} user={USER}>
          <EditableProbe seen={seen} />
        </DocEditor.Root>
      </AgentspaceProvider>,
    );
    expect(seen[0]).toBe(false);
  });
});
