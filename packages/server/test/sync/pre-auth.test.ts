import { EventEmitter } from "node:events";
import type { IncomingMessage } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { memoryAdapter } from "../../src/persistence/memory";
import { createServer } from "../../src/server";
import { handleConnection } from "../../src/sync/connection";
import type { AgentspaceServer, User } from "../../src/types";

const never = (): Promise<User | null> => new Promise(() => undefined);
const closeCode = (ws: WebSocket): Promise<number> => new Promise((resolve) => ws.once("close", resolve));
const opened = (ws: WebSocket): Promise<void> => new Promise((resolve) => ws.once("open", () => resolve()));

let current: AgentspaceServer | null = null;

afterEach(async () => {
  await current?.close();
  current = null;
});

async function boot(extra: { maxPendingBytes?: number; authTimeoutMs?: number }) {
  current = createServer({ persistence: memoryAdapter(), authenticate: never, ...extra });
  const { port } = await current.listen();
  return new WebSocket(`ws://127.0.0.1:${port}/sync/doc1?token=t`);
}

function fakeSocket() {
  const ws = Object.assign(new EventEmitter(), { close: vi.fn(), send: vi.fn(), readyState: 1 });
  const send = (bytes: number) => ws.emit("message", Buffer.alloc(bytes), true);
  return { ws, send };
}

describe("pre-auth limits", () => {
  it("closes 1009 when buffered bytes exceed the limit before auth resolves", async () => {
    const ws = await boot({});
    await opened(ws);
    const code = closeCode(ws);
    ws.send(Buffer.alloc(1024 * 1024 + 1));
    expect(await code).toBe(1009);
  });

  it("releases the buffer on overflow and never replays it", async () => {
    const { ws, send } = fakeSocket();
    let resolveAuth: (user: User) => void = () => undefined;
    const registry = { acquire: vi.fn(), release: vi.fn() };
    const done = handleConnection(ws as never, { url: "/sync/doc1?token=t" } as IncomingMessage, {
      registry: registry as never,
      authenticate: () => new Promise((resolve) => (resolveAuth = resolve)),
      maxPendingBytes: 1000,
      authTimeoutMs: 10_000,
    });
    send(600);
    send(600);
    expect(ws.close).toHaveBeenCalledWith(1009, expect.any(String));
    resolveAuth({ id: "u", name: "n", role: "editor" });
    await done;
    expect(registry.acquire).not.toHaveBeenCalled();
  });

  it("counts many small messages by bytes", async () => {
    const { ws, send } = fakeSocket();
    const done = handleConnection(ws as never, { url: "/sync/doc1?token=t" } as IncomingMessage, {
      registry: { acquire: vi.fn(), release: vi.fn() } as never,
      authenticate: never,
      maxPendingBytes: 100,
      authTimeoutMs: 20,
    });
    for (let i = 0; i < 20; i++) send(10);
    expect(ws.close).toHaveBeenCalledWith(1009, expect.any(String));
    await done;
  });

  it("closes 4408 when authenticate never resolves", async () => {
    const ws = await boot({ authTimeoutMs: 50 });
    expect(await closeCode(ws)).toBe(4408);
  });
});
