import type { IncomingMessage } from "node:http";
import type { RawData, WebSocket } from "ws";
import type { DocRegistry } from "../docs/registry";
import type { ServerOptions } from "../types";
import { contextFor } from "./doc-context";
import { parseSyncUrl } from "./route";
import { Session } from "./session";

const MAX_BUFFERED = 256;

export type ConnectionDeps = {
  registry: DocRegistry;
  authenticate: ServerOptions["authenticate"];
};

function toBytes(data: RawData): Uint8Array {
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

export async function handleConnection(
  ws: WebSocket,
  req: IncomingMessage,
  deps: ConnectionDeps,
): Promise<void> {
  const buffered: Uint8Array[] = [];
  let session: Session | null = null;
  let acquired: string | null = null;
  let closed = false;

  ws.on("error", () => undefined);
  ws.on("message", (data, isBinary) => {
    if (!isBinary) return ws.close(1003, "binary messages only");
    if (session) return session.receive(toBytes(data));
    if (buffered.length >= MAX_BUFFERED) return ws.close(1008, "too many early messages");
    buffered.push(toBytes(data));
  });
  ws.on("close", () => {
    closed = true;
    session?.dispose();
    if (acquired !== null) deps.registry.release(acquired);
    acquired = null;
  });

  const route = parseSyncUrl(req.url);
  if (!route || route.token === "") return ws.close(route ? 4401 : 4400, "rejected");
  const user = await deps.authenticate(route.token, route.docId).catch(() => null);
  if (!user) return ws.close(4401, "auth failed");
  if (user.role !== "editor" && user.role !== "viewer") return ws.close(4403, "role not allowed");
  if (closed) return;

  const doc = await deps.registry.acquire(route.docId);
  if (closed) return deps.registry.release(route.docId);
  acquired = route.docId;
  session = new Session(ws, doc, contextFor(doc), user.role);
  for (const message of buffered.splice(0)) session.receive(message);
}
