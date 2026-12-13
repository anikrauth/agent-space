import { editDoc, readDoc } from "@agentspace/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { memoryAdapter } from "../../src/persistence/memory";
import type { AgentspaceServer } from "../../src/types";
import { appendText } from "../helpers/edits";
import { connect, disconnectAll, docTexts, startServer, until } from "../helpers/client";

let current: AgentspaceServer | null = null;

async function boot(adapter = memoryAdapter()) {
  const started = await startServer(adapter);
  current = started.server;
  return { ...started, adapter };
}

afterEach(async () => {
  disconnectAll();
  await current?.close();
  current = null;
});

describe("sync", () => {
  it("two editors converge", async () => {
    const { port } = await boot();
    const a = await connect(port, "doc1", "ed1");
    const b = await connect(port, "doc1", "ed2");
    await editDoc(a.ydoc, appendText("from a"));
    await until(async () => (await docTexts(b.ydoc)).includes("from a"));
    await editDoc(b.ydoc, appendText("from b"));
    await until(async () => (await docTexts(a.ydoc)).includes("from b"));
    expect(await readDoc(a.ydoc)).toEqual(await readDoc(b.ydoc));
  });

  it("viewer edits are ignored", async () => {
    const adapter = memoryAdapter();
    const appended = vi.spyOn(adapter, "appendUpdate");
    const { port } = await boot(adapter);
    const editor = await connect(port, "doc1", "ed1");
    await editDoc(editor.ydoc, appendText("base"));
    const viewer = await connect(port, "doc1", "view");
    await until(async () => (await docTexts(viewer.ydoc)).includes("base"));
    await current?.flush();
    const before = appended.mock.calls.length;
    const editorBefore = await readDoc(editor.ydoc);
    await editDoc(viewer.ydoc, appendText("viewer edit"));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await current?.flush();
    expect(await readDoc(editor.ydoc)).toEqual(editorBefore);
    expect(appended.mock.calls.length).toBe(before);
    expect(await docTexts(viewer.ydoc)).toContain("viewer edit");
    const late = await connect(port, "doc1", "ed2");
    expect(await docTexts(late.ydoc)).not.toContain("viewer edit");
  });

  it("viewer receives editor updates", async () => {
    const { port } = await boot();
    const editor = await connect(port, "doc1", "ed1");
    const viewer = await connect(port, "doc1", "view");
    await editDoc(editor.ydoc, appendText("live"));
    await until(async () => (await docTexts(viewer.ydoc)).includes("live"));
  });

  it("awareness propagates", async () => {
    const { port } = await boot();
    const a = await connect(port, "doc1", "ed1");
    const b = await connect(port, "doc1", "ed2");
    a.provider.awareness.setLocalStateField("user", { name: "A" });
    await until(() =>
      [...b.provider.awareness.getStates().values()].some(
        (s) => (s.user as { name?: string } | undefined)?.name === "A",
      ),
    );
  });

  it("many clients opening one unloaded doc load it once", async () => {
    const adapter = memoryAdapter();
    const load = vi.spyOn(adapter, "load");
    const { port } = await boot(adapter);
    await Promise.all(Array.from({ length: 10 }, () => connect(port, "doc1", "ed1")));
    expect(load).toHaveBeenCalledTimes(1);
  });
});
