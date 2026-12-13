import * as Y from "yjs";
import type { PersistenceAdapter } from "../persistence/types";

export const RETRY_START_MS = 100;
export const RETRY_CAP_MS = 30_000;

export class DocStore {
  private queue: Promise<void> = Promise.resolve();
  private dirty = false;
  private skipped = 0;
  private pending = 0;
  private delay = RETRY_START_MS;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly adapter: PersistenceAdapter,
    private readonly docId: string,
    private readonly doc: Y.Doc,
    private readonly compactEvery: number,
  ) {}

  get tail(): Promise<void> {
    return this.queue;
  }

  push(update: Uint8Array): void {
    if (this.dirty) {
      this.skipped++;
      return;
    }
    void this.enqueue(() => this.append(update));
    if (++this.pending < this.compactEvery) return;
    this.pending = 0;
    const snapshot = Y.encodeStateAsUpdate(this.doc);
    this.enqueue(() => this.adapter.compact(this.docId, snapshot)).catch((error) =>
      console.error("[agentspace] periodic compaction failed", error),
    );
  }

  async compactNow(): Promise<void> {
    await this.enqueue(async () => {
      const mark = this.skipped;
      await this.adapter.compact(this.docId, Y.encodeStateAsUpdate(this.doc));
      if (this.dirty && mark === this.skipped) this.clean();
    });
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async append(update: Uint8Array): Promise<void> {
    if (this.dirty) {
      this.skipped++;
      return;
    }
    try {
      await this.adapter.appendUpdate(this.docId, update);
    } catch (error) {
      console.error("[agentspace] append failed, switching to snapshot recovery", error);
      this.dirty = true;
      this.schedule(this.delay);
    }
  }

  private schedule(ms: number): void {
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.recover();
    }, ms);
  }

  private async recover(): Promise<void> {
    try {
      await this.compactNow();
    } catch (error) {
      console.error("[agentspace] recovery compaction failed", error);
      this.delay = Math.min(this.delay * 2, RETRY_CAP_MS);
      this.schedule(this.delay);
      return;
    }
    if (this.dirty) this.schedule(0);
  }

  private clean(): void {
    this.dirty = false;
    this.delay = RETRY_START_MS;
    this.pending = 0;
    this.dispose();
  }
}
