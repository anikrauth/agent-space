import * as Y from "yjs";
import type { PersistenceAdapter } from "../persistence/types";

type Entry = {
  doc: Y.Doc;
  ready: Promise<Y.Doc>;
  refs: number;
  pending: number;
  queue: Promise<void>;
  timer: ReturnType<typeof setTimeout> | null;
  unloading: Promise<void> | null;
};

export type RegistryOptions = { unloadAfterMs: number; compactEvery: number };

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

  private scheduleUnload(docId: string, entry: Entry): void {
    if (entry.timer || entry.unloading) return;
    entry.timer = setTimeout(() => void this.unload(docId, entry), this.opts.unloadAfterMs);
  }

  async flush(): Promise<void> {
    let snapshot: Promise<void>[];
    do {
      snapshot = [...this.entries.values()].map((e) => e.queue);
      await Promise.all(snapshot);
    } while ([...this.entries.values()].some((e, i) => e.queue !== snapshot[i]));
  }

  async close({ compact = true }: { compact?: boolean } = {}): Promise<void> {
    this.closed = true;
    const entries = [...this.entries.entries()];
    await Promise.all(entries.map(([, e]) => e.ready.catch(() => undefined)));
    for (const [docId, entry] of entries) {
      if (entry.timer) clearTimeout(entry.timer);
      await entry.queue;
      if (compact) await this.adapter.compact(docId, Y.encodeStateAsUpdate(entry.doc));
      entry.doc.destroy();
    }
    this.entries.clear();
  }

  private open(docId: string): Entry {
    const doc = new Y.Doc();
    const entry: Entry = {
      doc,
      ready: Promise.resolve(doc),
      refs: 0,
      pending: 0,
      queue: Promise.resolve(),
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
    entry.doc.on("update", (update: Uint8Array) => this.persist(docId, entry, update));
    return entry.doc;
  }

  private persist(docId: string, entry: Entry, update: Uint8Array): void {
    this.enqueue(entry, () => this.adapter.appendUpdate(docId, update));
    if (++entry.pending < this.opts.compactEvery) return;
    entry.pending = 0;
    const snapshot = Y.encodeStateAsUpdate(entry.doc);
    this.enqueue(entry, () => this.adapter.compact(docId, snapshot));
  }

  private enqueue(entry: Entry, task: () => Promise<void>): void {
    entry.queue = entry.queue.then(task).catch((error) => {
      console.error("[agentspace] persistence failure", error);
    });
  }

  private unload(docId: string, entry: Entry): Promise<void> {
    entry.timer = null;
    entry.unloading = (async () => {
      await entry.queue;
      await this.adapter.compact(docId, Y.encodeStateAsUpdate(entry.doc));
      entry.doc.destroy();
      this.entries.delete(docId);
    })().catch((error) => {
      console.error("[agentspace] unload failure", error);
      entry.unloading = null;
      if (entry.refs === 0) this.scheduleUnload(docId, entry);
    });
    return entry.unloading;
  }
}
