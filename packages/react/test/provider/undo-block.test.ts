import { $getRoot } from "lexical";
import { describe, expect, it } from "vitest";
import {
  anaEdits,
  anaLine,
  anaUndo,
  appendListItem,
  benTypes,
  blocks,
  expectBoth,
  json,
  pressEnter,
  splitAt,
  typeAtStartOfSecond,
  typeInLast,
} from "../helpers/block-scenarios";

async function anaParagraphBenTypes() {
  const pair = await anaLine();
  await anaEdits(pair, pressEnter);
  await benTypes(pair, typeInLast("B1"));
  expectBoth(pair, ["A1", "B1"]);
  return pair;
}

describe("whole-block undo", () => {
  it("undo of Ana's new paragraph keeps Ben's text in it", async () => {
    const pair = await anaParagraphBenTypes();
    await anaUndo(pair);
    expectBoth(pair, ["A1", "B1"]);
  });

  it("a fully kept step uses up one undo and leaves earlier steps on the stack", async () => {
    const pair = await anaParagraphBenTypes();
    await anaUndo(pair);
    expect(pair.ana.undoManager.undoStack).toHaveLength(1);
    await anaUndo(pair);
    expectBoth(pair, ["", "B1"]);
  });

  it("undo of Ana's new list item keeps Ben's text in it", async () => {
    const pair = await anaLine();
    await anaEdits(pair, appendListItem);
    await benTypes(pair, typeInLast("B1"));
    expectBoth(pair, ["A1", "B1"]);
    await anaUndo(pair);
    for (const peer of [pair.ana, pair.ben]) {
      const items = peer.editor
        .getEditorState()
        .read(() => $getRoot().getAllTextNodes().map((node) => node.getParentOrThrow().getType()));
      expect(items.filter((type) => type === "listitem")).toHaveLength(1);
      expect(blocks(peer)).toEqual(["A1", "B1"]);
    }
  });

  it("split then undo restores Ana's text and keeps Ben's paragraph", async () => {
    const pair = await anaLine("helloworld");
    await anaEdits(pair, splitAt(5));
    expectBoth(pair, ["hello", "world"]);
    await benTypes(pair, typeAtStartOfSecond("B"));
    expectBoth(pair, ["hello", "Bworld"]);
    await anaUndo(pair);
    expect(json(pair.ana)).toBe(json(pair.ben));
    const [first, ...rest] = blocks(pair.ana);
    expect(first).toBe("helloworld");
    expect(rest.join("")).toContain("B");
  });

  it("undo of Ana's paragraph with only her text removes it", async () => {
    const pair = await anaLine();
    await anaEdits(pair, pressEnter);
    await anaEdits(pair, typeInLast("A2"));
    expectBoth(pair, ["A1", "A2"]);
    await anaUndo(pair);
    await anaUndo(pair);
    expectBoth(pair, ["A1"]);
  });

  it("peers converge after undo and further typing by both", async () => {
    const pair = await anaParagraphBenTypes();
    await anaUndo(pair);
    await anaEdits(pair, typeInLast("X"));
    await benTypes(pair, typeInLast("Y"));
    expect(json(pair.ana)).toBe(json(pair.ben));
  });
});
