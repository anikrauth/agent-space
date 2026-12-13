import * as Y from "yjs";
import type { PersistenceAdapter } from "../persistence/types";
import { DocStore, RETRY_CAP_MS, RETRY_START_MS } from "./doc-store";

type Entry = {
  doc: Y.Doc;
  ready: Promise<Y.Doc>;
  store: DocStore;
  refs: number;
  unloadRetryMs: number;
  timer: ReturnType<typeof setTimeout> | null;
  unloading: Promise<void> | null;
};

export type RegistryOptions = {
  unloadAfterMs: number;
  compactEvery: number;
  initialState?: (docId: string) => Promise<Uint8Array | null>;
};

export class DocRegistry {
  private readonly entries = new Map<string, Entry>();
  private closed = false;

  constructor(
    private readonly adapter: PersistenceAdapter,
    private readonly opts: RegistryOptions,
  ) {}

  async acquire(docId: string): Promise<Y.Doc> {
    if (this.closed) throw new Error("registry closed");
    const existing = this.entries.get(docId);
    if (existing?.unloading) {
      await existing.unloading;
      return this.acquire(docId);
    }
    const entry = existing ?? this.open(docId);
    entry.refs++;
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
    try {
      return await entry.ready;
    } catch (error) {
      entry.refs--;
      throw error;
    }
  }

  release(docId: string): void {
    const entry = this.entries.get(docId);
    if (!entry || entry.refs === 0) return;
    entry.refs--;
    if (entry.refs === 0) this.scheduleUnload(docId, entry);
  }

  private scheduleUnload(docId: string, entry: Entry, delayMs = this.opts.unloadAfterMs): void {
    if (entry.timer || entry.unloading) return;
    entry.timer = setTimeout(() => void this.unload(docId, entry), delayMs);
  }

  async flush(): Promise<void> {
    let snapshot: Promise<void>[];
    do {
      snapshot = [...this.entries.values()].map((e) => e.store.tail);
      await Promise.all(snapshot);
    } while ([...this.entries.values()].some((e, i) => e.store.tail !== snapshot[i]));
  }

  async close({ compact = true }: { compact?: boolean } = {}): Promise<void> {
    this.closed = true;
    const entries = [...this.entries.entries()];
    await Promise.all(entries.map(([, e]) => e.ready.catch(() => undefined)));
    const failed: string[] = [];
    let cause: unknown;
    for (const [docId, entry] of entries) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = null;
      entry.store.dispose();
      try {
        await (compact ? entry.store.compactNow() : entry.store.tail);
      } catch (error) {
        failed.push(docId);
        cause = error;
        continue;
      }
      entry.doc.destroy();
      this.entries.delete(docId);
    }
    if (failed.length > 0) {
      throw new Error(`final compaction failed for ${failed.length} doc(s): ${failed.join(", ")}`, { cause });
    }
  }

  private open(docId: string): Entry {
    const doc = new Y.Doc();
    const entry: Entry = {
      doc,
      ready: Promise.resolve(doc),
      store: new DocStore(this.adapter, docId, doc, this.opts.compactEvery),
      refs: 0,
      unloadRetryMs: RETRY_START_MS,
      timer: null,
      unloading: null,
    };
    entry.ready = this.load(docId, entry).catch((error) => {
      this.entries.delete(docId);
      doc.destroy();
      throw error;
    });
    this.entries.set(docId, entry);
    return entry;
  }

  private async load(docId: string, entry: Entry): Promise<Y.Doc> {
    const stored = await this.adapter.load(docId);
    if (stored) Y.applyUpdate(entry.doc, stored);
    else await this.seed(docId, entry);
    entry.doc.on("update", (update: Uint8Array) => entry.store.push(update));
    return entry.doc;
  }

  private async seed(docId: string, entry: Entry): Promise<void> {
    const seed = await this.opts.initialState?.(docId);
    if (!seed || seed.length === 0) return;
    Y.applyUpdate(entry.doc, seed);
    await entry.store.compactNow();
  }

  private unload(docId: string, entry: Entry): Promise<void> {
    entry.timer = null;
    entry.unloading = (async () => {
      await entry.store.compactNow();
      entry.store.dispose();
      entry.doc.destroy();
      this.entries.delete(docId);
    })().catch((error) => {
      console.error("[agentspace] unload failure", error);
      entry.unloading = null;
      const delay = Math.min(entry.unloadRetryMs, this.opts.unloadAfterMs);
      entry.unloadRetryMs = Math.min(entry.unloadRetryMs * 2, RETRY_CAP_MS);
      if (entry.refs === 0) this.scheduleUnload(docId, entry, delay);
    });
    return entry.unloading;
  }
}
