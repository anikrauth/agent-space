import { memoryAdapter } from "../../src/persistence/memory";
import type { PersistenceAdapter } from "../../src/persistence/types";

export type Faulty = PersistenceAdapter & {
  inner: PersistenceAdapter;
  failAppends: number;
  failCompacts: number;
  appendCalls: number;
  compactCalls: number;
  beforeCompact: (() => void) | null;
};

export function faultyAdapter(inner: PersistenceAdapter = memoryAdapter()): Faulty {
  const faulty: Faulty = {
    inner,
    failAppends: 0,
    failCompacts: 0,
    appendCalls: 0,
    compactCalls: 0,
    beforeCompact: null,
    load: (docId) => inner.load(docId),
    list: (query) => inner.list(query),
    async appendUpdate(docId, update) {
      faulty.appendCalls++;
      if (faulty.failAppends > 0) {
        faulty.failAppends--;
        throw new Error("append down");
      }
      await inner.appendUpdate(docId, update);
    },
    async compact(docId, snapshot) {
      faulty.compactCalls++;
      faulty.beforeCompact?.();
      faulty.beforeCompact = null;
      if (faulty.failCompacts > 0) {
        faulty.failCompacts--;
        throw new Error("compact down");
      }
      await inner.compact(docId, snapshot);
    },
  };
  return faulty;
}
