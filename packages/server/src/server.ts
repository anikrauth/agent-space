import type { AddressInfo } from "node:net";
import { WebSocketServer } from "ws";
import { DocRegistry } from "./docs/registry";
import { handleConnection } from "./sync/connection";
import type { AgentspaceServer, ServerOptions } from "./types";

const MAX_PAYLOAD = 64 * 1024 * 1024;
const MAX_PENDING_BYTES = 1024 * 1024;
const AUTH_TIMEOUT_MS = 10_000;

export function createServer(opts: ServerOptions): AgentspaceServer {
  const registry = new DocRegistry(opts.persistence, {
    unloadAfterMs: opts.unloadAfterMs ?? 60_000,
    compactEvery: opts.compactEvery ?? 500,
    initialState: opts.initialState,
  });
  let wss: WebSocketServer | null = null;

  return {
    async listen() {
      if (wss) throw new Error("server is already listening");
      const server = new WebSocketServer({ port: opts.port ?? 0, maxPayload: MAX_PAYLOAD });
      wss = server;
      server.on("connection", (ws, req) => {
        handleConnection(ws, req, {
          registry,
          authenticate: opts.authenticate,
          maxPendingBytes: opts.maxPendingBytes ?? MAX_PENDING_BYTES,
          authTimeoutMs: opts.authTimeoutMs ?? AUTH_TIMEOUT_MS,
        }).catch(() => ws.close(1011, "internal error"));
      });
      await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
      return { port: (server.address() as AddressInfo).port };
    },
    async close({ compact = true } = {}) {
      const server = wss;
      wss = null;
      if (server) {
        for (const client of server.clients) client.terminate();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await registry.close({ compact });
    },
    flush: () => registry.flush(),
  };
}
