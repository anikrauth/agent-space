import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  type ElementNode,
} from "lexical";
import { expect } from "vitest";
import * as Y from "yjs";
import { registerUndoFilter } from "../../src/provider/undo-filter";
import { createPeer, link, type Peer } from "./collab-pair";

export const typeAtEnd = (text: string) => () => {
  ($getRoot().getFirstChildOrThrow() as ElementNode).selectEnd();
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertText(text);
};

export const bold = (from: number, to: number) => () => {
  const node = $getRoot().getFirstDescendant();
  if (!$isTextNode(node)) throw new Error("no text");
  node.select(from, to);
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.formatText("bold");
};

export const hasBold = (peer: Peer) =>
  peer.editor.getEditorState().read(() =>
    $getRoot()
      .getAllTextNodes()
      .some((node) => node.hasFormat("bold")),
  );

export const paragraphOf = (peer: Peer) =>
  peer.doc.get("root", Y.XmlText).toDelta()[0].insert as Y.XmlText;

export const paragraphItems = (peer: Peer) => {
  const items: Y.Item[] = [];
  for (let item = paragraphOf(peer)._start; item !== null; item = item.right) items.push(item);
  return items;
};

export async function setup(filtered: boolean) {
  const ana = createPeer(1);
  const ben = createPeer(2);
  if (filtered) {
    registerUndoFilter(ana.doc);
    registerUndoFilter(ben.doc);
  }
  const flush = link(ana, ben);
  await ben.edit(() => $getRoot().append($createParagraphNode()));
  await flush();
  return { ana, ben, flush };
}

export async function anaCreatesBenTypes(filtered: boolean) {
  const pair = await setup(filtered);
  await pair.ana.edit(typeAtEnd("A1"));
  await pair.flush();
  await pair.ben.edit(typeAtEnd("B1"));
  await pair.flush();
  expect([pair.ana.text(), pair.ben.text()]).toEqual(["A1B1", "A1B1"]);
  return pair;
}

export const texts = (a: Peer, b: Peer) => [a.text(), b.text()];
