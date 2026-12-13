import * as Y from "yjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocRegistry } from "../../src/docs/registry";
import { memoryAdapter } from "../../src/persistence/memory";

function spyAdapter() {
  const inner = memoryAdapter();
  return {
    ...inner,
    load: vi.fn(async (docId: string) => {
      await Promise.resolve();
      return inner.load(docId);
    }),
    appendUpdate: vi.fn(inner.appendUpdate),
    compact: vi.fn(inner.compact),
  };
}

const edit = (doc: Y.Doc, n: number) => {
  for (let i = 0; i < n; i++) doc.getText("t").insert(0, "x");
};

describe("DocRegistry", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("concurrent acquire loads once", async () => {
    const adapter = spyAdapter();
    const registry = new DocRegistry(adapter, { unloadAfterMs: 60_000, compactEvery: 500 });
    const docs = await Promise.all(Array.from({ length: 20 }, () => registry.acquire("d1")));
    expect(adapter.load).toHaveBeenCalledTimes(1);
    expect(new Set(docs).size).toBe(1);
  });

  it("compacts every N updates", async () => {
    const adapter = spyAdapter();
    const registry = new DocRegistry(adapter, { unloadAfterMs: 60_000, compactEvery: 3 });
    edit(await registry.acquire("d1"), 7);
    await registry.flush();
    expect(adapter.appendUpdate).toHaveBeenCalledTimes(7);
    expect(adapter.compact).toHaveBeenCalledTimes(2);
  });

  it("unloads after delay and compacts", async () => {
    const adapter = spyAdapter();
    const registry = new DocRegistry(adapter, { unloadAfterMs: 60_000, compactEvery: 500 });
    edit(await registry.acquire("d1"), 1);
    registry.release("d1");
    await vi.advanceTimersByTimeAsync(59_999);
    expect(adapter.compact).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.compact).toHaveBeenCalledTimes(1);
    const doc = await registry.acquire("d1");
    expect(adapter.load).toHaveBeenCalledTimes(2);
    expect(doc.getText("t").toString()).toBe("x");
  });

  it("reacquire cancels unload", async () => {
    const adapter = spyAdapter();
    const registry = new DocRegistry(adapter, { unloadAfterMs: 60_000, compactEvery: 500 });
    const first = await registry.acquire("d1");
    registry.release("d1");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await registry.acquire("d1")).toBe(first);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(adapter.compact).not.toHaveBeenCalled();
    expect(adapter.load).toHaveBeenCalledTimes(1);
  });

  it("acquire during unload waits and sees the final state", async () => {
    const adapter = spyAdapter();
    const registry = new DocRegistry(adapter, { unloadAfterMs: 10, compactEvery: 500 });
    edit(await registry.acquire("d1"), 2);
    registry.release("d1");
    await vi.advanceTimersByTimeAsync(10);
    const doc = await registry.acquire("d1");
    expect(doc.getText("t").toString()).toBe("xx");
  });
});
