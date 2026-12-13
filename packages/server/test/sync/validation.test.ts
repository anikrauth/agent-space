import { editDoc } from "@agentspace/core";
import { $getRoot, $parseSerializedNode, type SerializedLexicalNode } from "lexical";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import { fixture } from "../../../core/test/nodes/fixture";
import { memoryAdapter } from "../../src/persistence/memory";
import { updateMessage } from "../../src/sync/messages";
import type { AgentspaceServer } from "../../src/types";
import { connect, disconnectAll, docTexts, startServer, until } from "../helpers/client";

let current: AgentspaceServer | null = null;

afterEach(async () => {
  disconnectAll();
  await current?.close();
  current = null;
});

function bogusUpdate(type: unknown): Uint8Array {
  const doc = new Y.Doc();
  const updates: Uint8Array[] = [];
  doc.on("update", (u: Uint8Array) => updates.push(u));
  const root = doc.get("root", Y.XmlText) as Y.XmlText;
  const embed = new Y.XmlText();
  root.insertEmbed(0, embed);
  embed.setAttribute("__type", type as string);
  return Y.mergeUpdates(updates);
}

async function rawEditor(port: number, message: Uint8Array): Promise<number> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/sync/doc1?token=ed1`);
  await new Promise((resolve) => ws.once("open", resolve));
  const code = new Promise<number>((resolve) => ws.once("close", resolve));
  ws.send(message);
  return code;
}

describe("incoming update validation", () => {
  it("rejects an unknown __type with 1007 and leaves no trace", async () => {
    const adapter = memoryAdapter();
    const started = await startServer(adapter);
    current = started.server;
    const reader = await connect(started.port, "doc1", "ed2");
    expect(await rawEditor(started.port, updateMessage(bogusUpdate("evilnode")))).toBe(1007);
    await started.server.flush();
    expect(await docTexts(reader.ydoc)).toEqual([]);
    const stored = await adapter.load("doc1");
    expect(stored === null || !Buffer.from(stored).includes("evilnode")).toBe(true);
    await current.close();
    const raw = await adapter.load("doc1");
    expect(raw === null || !Buffer.from(raw).includes("evilnode")).toBe(true);
    current = null;
  });

  it("rejects a non-string __type", async () => {
    const started = await startServer(memoryAdapter());
    current = started.server;
    expect(await rawEditor(started.port, updateMessage(bogusUpdate({ a: 1 })))).toBe(1007);
  });

  it("keeps the doc readable for other clients after a rejection", async () => {
    const started = await startServer(memoryAdapter());
    current = started.server;
    const good = await connect(started.port, "doc1", "ed2");
    await editDoc(good.ydoc, () => {
      $getRoot().append($parseSerializedNode(fixture.root.children[0] as SerializedLexicalNode));
    });
    await rawEditor(started.port, updateMessage(bogusUpdate("evilnode")));
    const other = await connect(started.port, "doc1", "view");
    await until(async () => (await docTexts(other.ydoc)).includes("plain"));
  });

  it("accepts every block type, linebreak and tab", async () => {
    const started = await startServer(memoryAdapter());
    current = started.server;
    const writer = await connect(started.port, "doc1", "ed1");
    const reader = await connect(started.port, "doc1", "ed2");
    const extra = [
      { type: "linebreak", version: 1 },
      { type: "tab", version: 1, text: "\t", format: 0, detail: 2, mode: "normal", style: "" },
    ] as SerializedLexicalNode[];
    await editDoc(writer.ydoc, () => {
      const root = $getRoot();
      for (const child of fixture.root.children) root.append($parseSerializedNode(child as SerializedLexicalNode));
      const paragraph = root.getFirstChild();
      if (paragraph && "append" in paragraph) {
        for (const node of extra) (paragraph as never as { append(n: unknown): void }).append($parseSerializedNode(node));
      }
    });
    await until(async () => (await docTexts(reader.ydoc)).includes("highlight"));
    const types = new Set<string>();
    const walk = (node: { type: string; children?: unknown[] }) => {
      types.add(node.type);
      for (const child of node.children ?? []) walk(child as { type: string });
    };
    const { readDoc } = await import("@agentspace/core");
    walk((await readDoc(reader.ydoc)).root as never);
    for (const type of ["heading", "quote", "list", "listitem", "code", "table", "tablerow", "tablecell", "horizontalrule", "image", "paragraph", "text", "linebreak", "tab"]) {
      expect(types.has(type), type).toBe(true);
    }
    expect(writer.provider.wsconnected).toBe(true);
  });
});
