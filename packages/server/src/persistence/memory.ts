import * as Y from "yjs";
import { filterAndSort, titleOf } from "./shared";
import type { PersistenceAdapter } from "./types";

type Entry = { snapshot: Uint8Array | null; updates: Uint8Array[]; title: string; updatedAt: number };

export function memoryAdapter(): PersistenceAdapter {
  const docs = new Map<string, Entry>();
  const touch = (docId: string): Entry => {
    const found = docs.get(docId);
    if (found) return found;
    const created: Entry = { snapshot: null, updates: [], title: "Untitled", updatedAt: 0 };
    docs.set(docId, created);
    return created;
  };
  return {
    async load(docId) {
      const rec = docs.get(docId);
      if (!rec) return null;
      const parts = rec.snapshot ? [rec.snapshot, ...rec.updates] : rec.updates;
      return parts.length === 0 ? null : Y.mergeUpdates(parts);
    },
    async appendUpdate(docId, update) {
      const rec = touch(docId);
      rec.updates.push(update.slice());
      rec.updatedAt = Date.now();
    },
    async compact(docId, snapshot) {
      const rec = touch(docId);
      rec.snapshot = snapshot.slice();
      rec.updates = [];
      rec.title = titleOf(snapshot);
      rec.updatedAt = Date.now();
    },
    async list(query) {
      const all = [...docs].map(([docId, r]) => ({ docId, title: r.title, updatedAt: r.updatedAt }));
      return filterAndSort(all, query);
    },
  };
}
