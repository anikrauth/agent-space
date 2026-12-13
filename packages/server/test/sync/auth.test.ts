import { afterEach, describe, expect, it } from "vitest";
import { memoryAdapter } from "../../src/persistence/memory";
import type { AgentspaceServer } from "../../src/types";
import { connect, disconnectAll, startServer } from "../helpers/client";

let current: AgentspaceServer | null = null;

async function boot() {
  const started = await startServer(memoryAdapter());
  current = started.server;
  return started.port;
}

afterEach(async () => {
  disconnectAll();
  await current?.close();
  current = null;
});

describe("auth", () => {
  it("bad token closes 4401", async () => {
    const client = await connect(await boot(), "doc1", "nope");
    expect(await client.closed).toBe(4401);
  });

  it("missing token closes 4401", async () => {
    const client = await connect(await boot(), "doc1", "");
    expect(await client.closed).toBe(4401);
  });

  it("agent role closes 4403", async () => {
    const client = await connect(await boot(), "doc1", "bot");
    expect(await client.closed).toBe(4403);
  });

  it("invalid docId closes 4400", async () => {
    const port = await boot();
    for (const docId of ["../x", "a%2Fb", "x".repeat(65), "a b"]) {
      const client = await connect(port, docId, "ed1");
      expect(await client.closed).toBe(4400);
    }
  });

  it("valid editor and viewer sync", async () => {
    const port = await boot();
    const editor = await connect(port, "doc1", "ed1");
    const viewer = await connect(port, "doc1", "view");
    expect(editor.provider.synced).toBe(true);
    expect(viewer.provider.synced).toBe(true);
  });
});
