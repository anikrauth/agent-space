import { describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { isUndoManager } from "../../src/provider/undo-filter";
import {
  anaCreatesBenTypes,
  paragraphItems,
  paragraphOf,
  setup,
  texts,
  typeAtEnd,
} from "../helpers/undo-scenarios";

const itemKey = (item: Y.Item) => `${item.id.client}:${item.id.clock}`;

describe("registerUndoFilter composition", () => {
  it("keeps a filter the consumer set on the undo manager", async () => {
    const { ana, ben, flush } = await anaCreatesBenTypes(true);
    const consumer = vi.fn<(item: Y.Item) => boolean>(() => true);
    ana.undoManager.deleteFilter = consumer;
    ana.undoManager.undo();
    await flush();
    expect(consumer).toHaveBeenCalled();
    expect(texts(ana, ben)).toEqual(["B1", "B1"]);
  });

  it("lets the consumer filter block a delete", async () => {
    const { ana, ben, flush } = await anaCreatesBenTypes(true);
    const [, chars] = paragraphItems(ana);
    const blocked = new Set<Y.Item>([chars!]);
    ana.undoManager.deleteFilter = (item) => !blocked.has(item);
    ana.undoManager.undo();
    await flush();
    expect(texts(ana, ben)).toEqual(["A1B1", "A1B1"]);
  });

  it("installs the filter only once per undo manager", async () => {
    const { ana, flush } = await setup(true);
    const consumer = vi.fn<(item: Y.Item) => boolean>(() => true);
    ana.undoManager.deleteFilter = consumer;
    await ana.edit(typeAtEnd("A1"));
    await flush();
    ana.undoManager.undo();
    const installed = ana.undoManager.deleteFilter;
    await ana.edit(typeAtEnd("A2"));
    await flush();
    ana.undoManager.undo();
    expect(ana.undoManager.deleteFilter).toBe(installed);
    const keys = consumer.mock.calls.map(([item]) => itemKey(item));
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("sees text typed after a deleted embed", async () => {
    const { ana, ben, flush } = await setup(true);
    ana.doc.gc = false;
    ben.doc.gc = false;
    await ana.edit(typeAtEnd("A1"));
    await flush();
    const paragraph = paragraphOf(ben);
    ben.doc.transact(() => {
      paragraph.insertEmbed(3, new Y.Map());
      paragraph.insert(4, "B1");
      paragraph.delete(3, 1);
    });
    await flush();
    expect(texts(ana, ben)).toEqual(["A1B1", "A1B1"]);
    const embed = paragraphItems(ana)[2]!;
    expect(embed.content).toBeInstanceOf(Y.ContentType);
    expect(embed.deleted).toBe(true);

    ana.undoManager.undo();
    await flush();
    expect(texts(ana, ben)).toEqual(["B1", "B1"]);
  });
});

describe("isUndoManager", () => {
  it("recognises an undo manager from another yjs copy", () => {
    expect(isUndoManager({ deleteFilter: () => true, undoStack: [], redoStack: [] })).toBe(true);
    expect(isUndoManager({})).toBe(false);
    expect(isUndoManager(null)).toBe(false);
    expect(isUndoManager("x")).toBe(false);
  });
});

describe("undo and redo with the filter", () => {
  it("redo after a filtered undo restores Ana's text and keeps Ben's", async () => {
    const { ana, ben, flush } = await anaCreatesBenTypes(true);
    ana.undoManager.undo();
    await flush();
    expect(texts(ana, ben)).toEqual(["B1", "B1"]);

    ana.undoManager.redo();
    await flush();
    expect(texts(ana, ben)).toEqual(["A1B1", "A1B1"]);

    ana.undoManager.undo();
    await flush();
    expect(texts(ana, ben)).toEqual(["B1", "B1"]);

    await ben.edit(typeAtEnd("C"));
    await flush();
    expect(texts(ana, ben)).toEqual(["B1C", "B1C"]);
  });
});
