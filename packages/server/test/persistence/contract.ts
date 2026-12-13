import { setTitle } from "@agentspace/core";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import type { PersistenceAdapter } from "../../src/persistence/types";

export type AdapterHarness = {
  adapter: PersistenceAdapter;
  updateCount?: (docId: string) => number;
  cleanup: () => Promise<void>;
};

function textUpdates(): { updates: Uint8Array[]; doc: Y.Doc } {
  const doc = new Y.Doc();
  const updates: Uint8Array[] = [];
  doc.on("update", (u: Uint8Array) => updates.push(u));
  const text = doc.getText("t");
  text.insert(0, "a");
  text.insert(1, "b");
  text.insert(2, "c");
  return { updates, doc };
}

async function read(adapter: PersistenceAdapter, docId: string): Promise<string | null> {
  const data = await adapter.load(docId);
  if (!data) return null;
  const doc = new Y.Doc();
  Y.applyUpdate(doc, data);
  return doc.getText("t").toString();
}

export function runAdapterContract(name: string, make: () => Promise<AdapterHarness>): void {
  describe(`${name} adapter contract`, () => {
    it("load unknown returns null", async () => {
      const { adapter, cleanup } = await make();
      expect(await adapter.load("nope")).toBeNull();
      await cleanup();
    });

    it("append then load reconstructs", async () => {
      const { adapter, cleanup } = await make();
      for (const u of textUpdates().updates) await adapter.appendUpdate("d1", u);
      expect(await read(adapter, "d1")).toBe("abc");
      await cleanup();
    });

    it("compact replaces updates", async () => {
      const { adapter, updateCount, cleanup } = await make();
      const { updates, doc } = textUpdates();
      for (const u of updates) await adapter.appendUpdate("d1", u);
      expect(updateCount?.("d1") ?? 3).toBe(3);
      await adapter.compact("d1", Y.encodeStateAsUpdate(doc));
      expect(await read(adapter, "d1")).toBe("abc");
      expect(updateCount?.("d1") ?? 0).toBe(0);
      await cleanup();
    });

    it("list returns title after compact and filters", async () => {
      const { adapter, cleanup } = await make();
      for (const [docId, title] of [["q3", "Q3 plan"], ["hire", "Hiring"]] as const) {
        const doc = new Y.Doc();
        setTitle(doc, title);
        await adapter.compact(docId, Y.encodeStateAsUpdate(doc));
      }
      const hits = await adapter.list("q3");
      expect(hits).toHaveLength(1);
      expect(hits[0]).toMatchObject({ docId: "q3", title: "Q3 plan" });
      expect(await adapter.list()).toHaveLength(2);
      await cleanup();
    });
  });
}
