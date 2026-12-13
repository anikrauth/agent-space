import { $createParagraphNode, $createTextNode, $getRoot, $isElementNode } from "lexical";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { isBlockId } from "../../src/ids/create-id";
import { createYDoc, editDoc, readDoc } from "../../src/yjs/doc";

type Block = { children?: { text?: string }[]; $?: { id?: string } };

const append = (text: string) => () =>
  $getRoot().append($createParagraphNode().append($createTextNode(text)));

const sync = (from: Y.Doc, to: Y.Doc) =>
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));

describe("editDoc", () => {
  it("appends with id", async () => {
    const ydoc = await createYDoc();
    const state = await editDoc(ydoc, append("hi"));
    const last = state.root.children.at(-1) as Block;
    expect(last.children?.[0]?.text).toBe("hi");
    expect(isBlockId(last.$?.id)).toBe(true);
    expect(await readDoc(ydoc)).toEqual(state);
  });

  it("is incremental", async () => {
    const ydoc = await createYDoc();
    for (let i = 0; i < 20; i++) await editDoc(ydoc, append(`line ${i} with some text`));
    const fullSize = Y.encodeStateAsUpdate(ydoc).length;
    const sizes: number[] = [];
    ydoc.on("update", (u: Uint8Array) => sizes.push(u.length));
    await editDoc(ydoc, () => {
      const block = $getRoot().getChildAtIndex(1);
      if ($isElementNode(block)) block.append($createTextNode("!"));
    });
    expect(sizes).toHaveLength(1);
    expect(sizes[0]).toBeLessThan(fullSize);
  });

  it("two docs converge", async () => {
    const a = await createYDoc();
    const b = new Y.Doc();
    sync(a, b);
    await editDoc(a, append("from a"));
    await editDoc(b, append("from b"));
    sync(a, b);
    sync(b, a);
    expect(await readDoc(a)).toEqual(await readDoc(b));
  });

  it("origin is passed", async () => {
    const ydoc = await createYDoc();
    const origins: unknown[] = [];
    ydoc.on("afterTransaction", (tr: Y.Transaction) => origins.push(tr.origin));
    await editDoc(ydoc, append("x"), "test");
    expect(origins).toContain("test");
  });

  it("state vector stays one client", async () => {
    const ydoc = await createYDoc();
    for (let i = 0; i < 10; i++) await editDoc(ydoc, append(String(i)));
    expect(Y.decodeStateVector(Y.encodeStateVector(ydoc)).size).toBe(1);
  });

  it("serializes overlapping edits on one doc", async () => {
    const ydoc = await createYDoc();
    await Promise.all([editDoc(ydoc, append("1")), editDoc(ydoc, append("2"))]);
    const texts = (await readDoc(ydoc)).root.children.map((c) => (c as Block).children?.[0]?.text);
    expect(texts).toEqual([undefined, "1", "2"]);
  });
});
