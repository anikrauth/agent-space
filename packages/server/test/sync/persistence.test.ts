import { editDoc } from "@agentspace/core";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { sqliteAdapter } from "../../src/persistence/sqlite";
import { appendText } from "../helpers/edits";
import { connect, disconnectAll, docTexts, startServer, until } from "../helpers/client";

const cleanups: (() => Promise<void> | void)[] = [];

afterEach(async () => {
  disconnectAll();
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

describe("persistence", () => {
  it("restart without compaction keeps acked updates", async () => {
    const dir = mkdtempSync(join(tmpdir(), "agentspace-"));
    cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
    const filename = join(dir, "sync.db");

    const first = sqliteAdapter({ filename });
    const one = await startServer(first, { compactEvery: 10_000 });
    const a = await connect(one.port, "doc1", "ed1");
    const b = await connect(one.port, "doc1", "ed2");
    await editDoc(a.ydoc, appendText("survives"));
    await until(async () => (await docTexts(b.ydoc)).includes("survives"));
    await one.server.flush();
    await one.server.close({ compact: false });
    await first.close?.();
    disconnectAll();

    const second = sqliteAdapter({ filename });
    cleanups.push(() => second.close?.());
    const two = await startServer(second, { compactEvery: 10_000 });
    cleanups.push(() => two.server.close());
    const c = await connect(two.port, "doc1", "ed1");
    await until(async () => (await docTexts(c.ydoc)).includes("survives"));
    expect(await docTexts(c.ydoc)).toContain("survives");
  });

  it("compacts on close by default", async () => {
    const dir = mkdtempSync(join(tmpdir(), "agentspace-"));
    cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
    const adapter = sqliteAdapter({ filename: join(dir, "c.db") });
    cleanups.push(() => adapter.close?.());
    const { server, port } = await startServer(adapter);
    const a = await connect(port, "doc1", "ed1");
    const b = await connect(port, "doc1", "ed2");
    await editDoc(a.ydoc, appendText("x"));
    await until(async () => (await docTexts(b.ydoc)).includes("x"));
    await server.close();
    expect(await adapter.list()).toHaveLength(1);
    expect(await adapter.load("doc1")).not.toBeNull();
  });
});
