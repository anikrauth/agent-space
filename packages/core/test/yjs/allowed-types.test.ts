import { $getRoot, $parseSerializedNode, type SerializedLexicalNode } from "lexical";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createDocEditor } from "../../src/editor";
import { createYDoc, editDoc } from "../../src/yjs/doc";
import { ALLOWED_NODE_TYPES, NODE_TYPE_KEY } from "../../../server/src/sync/node-types";
import { fixture } from "../nodes/fixture";

const NOT_WRITTEN_BY_BINDING = new Set(["artificial"]);

function writtenTypes(update: Uint8Array): string[] {
  const out: string[] = [];
  for (const struct of Y.decodeUpdate(update).structs) {
    if (!(struct instanceof Y.Item) || struct.parentSub !== NODE_TYPE_KEY) continue;
    if (struct.content instanceof Y.ContentAny) out.push(...(struct.content.arr as string[]));
  }
  return out;
}

describe("server node type allow-list", () => {
  it("equals the types registered by createDocEditor", () => {
    const registered = [...createDocEditor()._nodes.keys()].filter((t) => !NOT_WRITTEN_BY_BINDING.has(t));
    expect([...ALLOWED_NODE_TYPES].sort()).toEqual(registered.sort());
  });

  it("covers every __type the binding writes", async () => {
    const ydoc = await createYDoc();
    const seen = new Set<string>();
    ydoc.on("update", (u: Uint8Array) => writtenTypes(u).forEach((t) => seen.add(t)));
    const extra = [
      { type: "linebreak", version: 1 },
      { type: "tab", version: 1, text: "\t", format: 0, detail: 2, mode: "normal", style: "" },
    ] as SerializedLexicalNode[];
    await editDoc(ydoc, () => {
      for (const child of fixture.root.children) $getRoot().append($parseSerializedNode(child as SerializedLexicalNode));
      const first = $getRoot().getFirstChild();
      if (first && "append" in first) {
        for (const node of extra) (first as unknown as { append(n: unknown): void }).append($parseSerializedNode(node));
      }
    });
    expect(seen.size).toBeGreaterThan(10);
    for (const type of seen) expect(ALLOWED_NODE_TYPES.has(type), type).toBe(true);
    for (const type of ["linebreak", "tab", "link"]) expect(ALLOWED_NODE_TYPES.has(type)).toBe(true);
  });
});
