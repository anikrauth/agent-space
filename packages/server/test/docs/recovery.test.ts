import * as Y from "yjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocRegistry } from "../../src/docs/registry";
import { faultyAdapter } from "./faulty-adapter";

const OPTS = { unloadAfterMs: 60_000, compactEvery: 500 };
const add = (doc: Y.Doc, text: string) => doc.getText("t").insert(doc.getText("t").length, text);

async function stored(adapter: { load(id: string): Promise<Uint8Array | null> }): Promise<string> {
  const data = await adapter.load("d1");
  const doc = new Y.Doc();
  if (data) Y.applyUpdate(doc, data);
  return doc.getText("t").toString();
}

describe("append failure recovery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stops appending after a failure, recovers by compacting, then resumes", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    const registry = new DocRegistry(adapter, OPTS);
    const doc = await registry.acquire("d1");
    add(doc, "a");
    await registry.flush();
    add(doc, "b");
    add(doc, "c");
    await registry.flush();
    expect(adapter.appendCalls).toBe(1);
    await vi.advanceTimersByTimeAsync(100);
    await registry.flush();
    expect(adapter.compactCalls).toBe(1);
    add(doc, "d");
    await registry.flush();
    expect(adapter.appendCalls).toBe(2);

    const restarted = new DocRegistry(adapter.inner, OPTS);
    expect((await restarted.acquire("d1")).getText("t").toString()).toBe("abcd");
  });

  it("retries a failing compact with doubling backoff until it succeeds", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    adapter.failCompacts = 3;
    const registry = new DocRegistry(adapter, OPTS);
    const doc = await registry.acquire("d1");
    add(doc, "a");
    add(doc, "b");
    await vi.advanceTimersByTimeAsync(99);
    expect(adapter.compactCalls).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.compactCalls).toBe(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(adapter.compactCalls).toBe(2);
    await vi.advanceTimersByTimeAsync(400);
    expect(adapter.compactCalls).toBe(3);
    expect(await stored(adapter.inner)).toBe("");
    await vi.advanceTimersByTimeAsync(800);
    expect(adapter.compactCalls).toBe(4);
    expect(await stored(adapter.inner)).toBe("ab");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(adapter.compactCalls).toBe(4);
  });

  it("caps the backoff at 30 seconds", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    adapter.failCompacts = Infinity;
    const registry = new DocRegistry(adapter, OPTS);
    add(await registry.acquire("d1"), "a");
    await vi.advanceTimersByTimeAsync(51_100);
    expect(adapter.compactCalls).toBe(9);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(adapter.compactCalls).toBe(9);
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.compactCalls).toBe(10);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(adapter.compactCalls).toBe(11);
  });

  it("keeps edits made while the recovery compact is running", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    const registry = new DocRegistry(adapter, OPTS);
    const doc = await registry.acquire("d1");
    add(doc, "a");
    await registry.flush();
    adapter.beforeCompact = () => add(doc, "b");
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(10);
    await registry.flush();
    expect(adapter.compactCalls).toBe(2);
    expect(await stored(adapter.inner)).toBe("ab");
    add(doc, "c");
    await registry.flush();
    expect(await stored(adapter.inner)).toBe("abc");
  });

  it("unload never drops a dirty doc while the adapter is failing", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    adapter.failCompacts = Infinity;
    const registry = new DocRegistry(adapter, { unloadAfterMs: 10, compactEvery: 500 });
    const doc = await registry.acquire("d1");
    add(doc, "a");
    registry.release("d1");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(adapter.compactCalls).toBeGreaterThan(1);
    expect(await registry.acquire("d1")).toBe(doc);
    registry.release("d1");
    adapter.failCompacts = 0;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await stored(adapter.inner)).toBe("a");
  });

  it("close rejects when the final compact fails and can be retried", async () => {
    const adapter = faultyAdapter();
    adapter.failAppends = 1;
    adapter.failCompacts = Infinity;
    const registry = new DocRegistry(adapter, OPTS);
    const doc = await registry.acquire("d1");
    add(doc, "a");
    add(doc, "b");
    await expect(registry.close()).rejects.toThrow(/d1/);
    adapter.failCompacts = 0;
    await registry.close();
    expect(await stored(adapter.inner)).toBe("ab");
  });
});
