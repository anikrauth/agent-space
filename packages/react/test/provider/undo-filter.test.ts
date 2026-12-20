import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  anaCreatesBenTypes,
  bold,
  hasBold,
  paragraphItems,
  setup,
  typeAtEnd,
} from "../helpers/undo-scenarios";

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
