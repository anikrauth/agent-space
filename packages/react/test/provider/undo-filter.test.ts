import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  type ElementNode,
} from "lexical";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { registerUndoFilter } from "../../src/provider/undo-filter";
import { createPeer, link, type Peer } from "../helpers/collab-pair";

const typeAtEnd = (text: string) => () => {
  ($getRoot().getFirstChildOrThrow() as ElementNode).selectEnd();
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.insertText(text);
};

const bold = (from: number, to: number) => () => {
  const node = $getRoot().getFirstDescendant();
  if (!$isTextNode(node)) throw new Error("no text");
  node.select(from, to);
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) throw new Error("no selection");
  selection.formatText("bold");
};

const hasBold = (peer: Peer) =>
  peer.editor.getEditorState().read(() =>
    $getRoot()
      .getAllTextNodes()
      .some((node) => node.hasFormat("bold")),
  );

const paragraphItems = (peer: Peer) => {
  const root = peer.doc.get("root", Y.XmlText);
  const paragraph = root.toDelta()[0].insert as Y.XmlText;
  const items: Y.Item[] = [];
  for (let item = paragraph._start; item !== null; item = item.right) items.push(item);
  return items;
};

async function setup(filtered: boolean) {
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

async function anaCreatesBenTypes(filtered: boolean) {
  const pair = await setup(filtered);
  await pair.ana.edit(typeAtEnd("A1"));
  await pair.flush();
  await pair.ben.edit(typeAtEnd("B1"));
  await pair.flush();
  expect([pair.ana.text(), pair.ben.text()]).toEqual(["A1B1", "A1B1"]);
  return pair;
}

describe("binding assumptions the undo filter relies on", () => {
  it("a v1 text node is a Y.Map marker embedded before its characters", async () => {
    const { ana } = await setup(false);
    await ana.edit(typeAtEnd("A1"));
    const [marker, chars] = paragraphItems(ana);
    expect(marker!.content).toBeInstanceOf(Y.ContentType);
    const type = (marker!.content as Y.ContentType).type as Y.Map<unknown>;
    expect(type).toBeInstanceOf(Y.Map);
    expect(type.get("__type")).toBe("text");
    expect(chars!.content).toBeInstanceOf(Y.ContentString);
    expect(chars!.origin).toEqual(marker!.lastId);
  });

  it("the UndoManager is the origin of the undo transaction", async () => {
    const { ana } = await setup(false);
    await ana.edit(typeAtEnd("A1"));
    const origins: unknown[] = [];
    ana.doc.on("beforeTransaction", (tr: Y.Transaction) => origins.push(tr.origin));
    ana.undoManager.undo();
    expect(origins[0]).toBe(ana.undoManager);
  });

  it("without the filter, Ana's undo orphans Ben's text", async () => {
    const { ana, ben, flush } = await anaCreatesBenTypes(false);
    ana.undoManager.undo();
    await flush();
    expect([ana.text(), ben.text()]).toEqual(["", ""]);
  });
});

describe("registerUndoFilter", () => {
  it("keeps Ben's text typed into the node Ana created", async () => {
    const { ana, ben, flush } = await anaCreatesBenTypes(true);
    ana.undoManager.undo();
    await flush();
    expect([ana.text(), ben.text()]).toEqual(["B1", "B1"]);

    await ben.edit(typeAtEnd("C"));
    await flush();
    expect([ana.text(), ben.text()]).toEqual(["B1C", "B1C"]);
  });

  it("still removes the marker when nobody else typed into the node", async () => {
    const { ana, ben, flush } = await setup(true);
    await ana.edit(typeAtEnd("A1"));
    await flush();
    ana.undoManager.undo();
    await flush();
    expect([ana.text(), ben.text()]).toEqual(["", ""]);
    expect(paragraphItems(ana).every((item) => item.deleted)).toBe(true);
  });

  it("undoes a format split of a collaborator's text normally", async () => {
    const { ana, ben, flush } = await setup(true);
    await ben.edit(typeAtEnd("hello world"));
    await flush();
    await ana.edit(bold(6, 11));
    await flush();
    expect([hasBold(ana), hasBold(ben)]).toEqual([true, true]);

    ana.undoManager.undo();
    await flush();
    expect([hasBold(ana), hasBold(ben)]).toEqual([false, false]);
    expect([ana.text(), ben.text()]).toEqual(["hello world", "hello world"]);
    const markers = paragraphItems(ana).filter(
      (item) => !item.deleted && item.content instanceof Y.ContentType,
    );
    expect(markers.map((item) => item.id.client)).toEqual([ben.doc.clientID]);
  });

  it("ignores transactions that are not undo or redo", async () => {
    const { ana } = await setup(true);
    const before = ana.undoManager.deleteFilter;
    await ana.edit(typeAtEnd("A1"));
    expect(ana.undoManager.deleteFilter).toBe(before);
  });
});
