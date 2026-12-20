import { $getRoot, $isTextNode } from "lexical";
import { describe, expect, it } from "vitest";
import {
  anaEdits,
  anaLine,
  anaUndo,
  benTypes,
  expectBoth,
  json,
  pressEnter,
  typeInLast,
} from "../helpers/block-scenarios";

const deleteLastChars = (count: number) => () => {
  const node = $getRoot().getLastDescendant();
  if (!$isTextNode(node)) throw new Error("no text");
  const size = node.getTextContentSize();
  node.spliceText(size - count, count, "", true);
};

const removeLastBlock = () => $getRoot().getLastChildOrThrow().remove();

describe("undo stack guard", () => {
  it("Ben deleted Ana's last step's text, so Ana's undo reverts her earlier step", async () => {
    const pair = await anaLine();
    await anaEdits(pair, typeInLast("A2"));
    expectBoth(pair, ["A1A2"]);
    await benTypes(pair, deleteLastChars(2));
    expectBoth(pair, ["A1"]);
    await anaUndo(pair);
    expectBoth(pair, [""]);
  });

  it("redo of a removal keeps the block Ben typed into and converges", async () => {
    const pair = await anaLine();
    await anaEdits(pair, pressEnter);
    await anaEdits(pair, typeInLast("A2"));
    await anaEdits(pair, removeLastBlock);
    expectBoth(pair, ["A1"]);
    await anaUndo(pair);
    expectBoth(pair, ["A1", "A2"]);
    await benTypes(pair, typeInLast("B"));
    expectBoth(pair, ["A1", "A2B"]);
    pair.ana.undoManager.redo();
    await pair.flush();
    expect(json(pair.ana)).toBe(json(pair.ben));
    expectBoth(pair, ["A1", "B"]);
    expect(pair.ana.undoManager.undoStack.length).toBeGreaterThan(0);
  });
});
