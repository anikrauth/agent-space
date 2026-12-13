import * as Y from "yjs";
import { describe, expect, it, vi } from "vitest";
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

function seedUpdate() {
  const doc = new Y.Doc();
  doc.getText("t").insert(0, "seeded");
  return Y.encodeStateAsUpdate(doc);
}

const options = { unloadAfterMs: 60_000, compactEvery: 500 };

describe("initialState", () => {
  it("seeds an unknown doc once", async () => {
    const adapter = spyAdapter();
    const seed = seedUpdate();
    const initialState = vi.fn(async () => seed);
    const registry = new DocRegistry(adapter, { ...options, initialState });
    const docs = await Promise.all(Array.from({ length: 20 }, () => registry.acquire("new")));
    expect(initialState).toHaveBeenCalledTimes(1);
    expect(initialState).toHaveBeenCalledWith("new");
    expect(new Set(docs).size).toBe(1);
    expect(docs[0]?.getText("t").toString()).toBe("seeded");
    expect(adapter.compact).toHaveBeenCalledTimes(1);
    expect(adapter.appendUpdate).not.toHaveBeenCalled();
    const stored = new Y.Doc();
    Y.applyUpdate(stored, (await adapter.load("new"))!);
    expect(stored.getText("t").toString()).toBe("seeded");
  });

  it("does not seed an existing doc", async () => {
    const adapter = spyAdapter();
    await adapter.compact("old", seedUpdate());
    adapter.compact.mockClear();
    const initialState = vi.fn(async () => seedUpdate());
    const registry = new DocRegistry(adapter, { ...options, initialState });
    await registry.acquire("old");
    expect(initialState).not.toHaveBeenCalled();
    expect(adapter.compact).not.toHaveBeenCalled();
  });

  it("null seed leaves doc empty", async () => {
    const adapter = spyAdapter();
    const initialState = vi.fn(async () => null);
    const registry = new DocRegistry(adapter, { ...options, initialState });
    const doc = await registry.acquire("blank");
    expect(initialState).toHaveBeenCalledTimes(1);
    expect(doc.getText("t").length).toBe(0);
    expect(adapter.compact).not.toHaveBeenCalled();
  });

  it("empty seed leaves doc empty", async () => {
    const adapter = spyAdapter();
    const initialState = vi.fn(async () => new Uint8Array(0));
    const registry = new DocRegistry(adapter, { ...options, initialState });
    const doc = await registry.acquire("zero");
    expect(doc.getText("t").length).toBe(0);
    expect(adapter.compact).not.toHaveBeenCalled();
  });

  it("seed rejects", async () => {
    const adapter = spyAdapter();
    const seed = seedUpdate();
    const initialState = vi
      .fn<(docId: string) => Promise<Uint8Array | null>>()
      .mockRejectedValueOnce(new Error("seed down"))
      .mockResolvedValue(seed);
    const registry = new DocRegistry(adapter, { ...options, initialState });
    await expect(registry.acquire("flaky")).rejects.toThrow("seed down");
    const doc = await registry.acquire("flaky");
    expect(initialState).toHaveBeenCalledTimes(2);
    expect(adapter.load).toHaveBeenCalledTimes(2);
    expect(doc.getText("t").toString()).toBe("seeded");
  });
});
