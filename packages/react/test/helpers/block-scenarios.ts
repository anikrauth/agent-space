import { $createListItemNode, $createListNode } from "@lexical/list";
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  type ElementNode,
} from "lexical";
import { expect } from "vitest";
import type { Peer } from "./collab-pair";
import { setup, typeAtEnd } from "./undo-scenarios";

export const blocks = (peer: Peer) =>
  peer.editor.getEditorState().read(() =>
    $getRoot()
      .getChildren()
      .map((node) => node.getTextContent()),
  );

export const json = (peer: Peer) => JSON.stringify(peer.editor.getEditorState().toJSON());

export const typeInLast = (text: string) => () => {
  const last = $getRoot().getLastDescendant();
  if ($isTextNode(last)) last.select(last.getTextContentSize(), last.getTextContentSize());
  else (last as ElementNode).selectEnd();
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertText(text);
};

export const pressEnter = () => {
  ($getRoot().getLastChildOrThrow() as ElementNode).selectEnd();
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertParagraph();
};

export const splitAt = (offset: number) => () => {
  const node = $getRoot().getFirstDescendant();
  if (!$isTextNode(node)) throw new Error("no text");
  node.select(offset, offset);
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertParagraph();
};

export const typeAtStartOfSecond = (text: string) => () => {
  const node = ($getRoot().getChildAtIndex(1) as ElementNode).getFirstDescendant();
  if (!$isTextNode(node)) throw new Error("no text");
  node.select(0, 0);
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertText(text);
};

export const appendListItem = () => {
  const item = $createListItemNode();
  $getRoot().append($createListNode("bullet").append(item));
  item.select();
};

export async function anaLine(text = "A1") {
  const pair = await setup(true);
  await pair.ana.edit(typeAtEnd(text));
  await pair.flush();
  pair.ana.undoManager.stopCapturing();
  return pair;
}

export async function anaEdits(pair: Awaited<ReturnType<typeof anaLine>>, fn: () => void) {
  await pair.ana.edit(fn);
  await pair.flush();
  pair.ana.undoManager.stopCapturing();
}

export async function anaUndo(pair: Awaited<ReturnType<typeof anaLine>>) {
  pair.ana.undoManager.undo();
  await pair.flush();
}

export async function benTypes(pair: Awaited<ReturnType<typeof anaLine>>, fn: () => void) {
  await pair.ben.edit(fn);
  await pair.flush();
}

export const expectBoth = (pair: Awaited<ReturnType<typeof anaLine>>, expected: string[]) =>
  expect([blocks(pair.ana), blocks(pair.ben)]).toEqual([expected, expected]);
