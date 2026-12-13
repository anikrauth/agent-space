import type { IncomingMessage } from "node:http";
import type { RawData, WebSocket } from "ws";
import type * as Y from "yjs";
import type { DocRegistry } from "../docs/registry";
import type { ServerOptions, User } from "../types";
import { contextFor } from "./doc-context";
import { parseSyncUrl, type SyncRequest } from "./route";
import { Session } from "./session";

const MAX_BUFFERED = 256;

export type ConnectionDeps = {
  registry: DocRegistry;
  authenticate: ServerOptions["authenticate"];
  maxPendingBytes: number;
  authTimeoutMs: number;
};

type Admission = { user: User; role: "editor" | "viewer"; doc: Y.Doc } | { code: number; reason: string } | null;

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
  let pendingBytes = 0;
  let session: Session | null = null;
  let acquired: string | null = null;
  let dead = false;

  const fail = (code: number, reason: string): void => {
    dead = true;
    buffered.length = 0;
    pendingBytes = 0;
    ws.close(code, reason);
  };

  ws.on("error", () => undefined);
  ws.on("message", (data, isBinary) => {
    if (dead) return;
    if (!isBinary) return fail(1003, "binary messages only");
    if (session) return session.receive(toBytes(data));
    const bytes = toBytes(data);
    if (buffered.length >= MAX_BUFFERED) return fail(1008, "too many early messages");
    pendingBytes += bytes.byteLength;
    if (pendingBytes > deps.maxPendingBytes) return fail(1009, "pre-auth buffer limit");
    buffered.push(bytes);
  });
  ws.on("close", () => {
    dead = true;
    buffered.length = 0;
    session?.dispose();
    if (acquired !== null) deps.registry.release(acquired);
    acquired = null;
  });

  const admit = async (route: SyncRequest): Promise<Admission> => {
    const user = await deps.authenticate(route.token, route.docId).catch(() => null);
    if (!user) return { code: 4401, reason: "auth failed" };
    if (user.role !== "editor" && user.role !== "viewer") return { code: 4403, reason: "role not allowed" };
    if (dead) return null;
    const doc = await deps.registry.acquire(route.docId);
    if (dead) {
      deps.registry.release(route.docId);
      return null;
    }
    acquired = route.docId;
    return { user, role: user.role, doc };
  };

  const route = parseSyncUrl(req.url);
  if (!route || route.token === "") return fail(route ? 4401 : 4400, "rejected");

  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<"expired">((resolve) => {
    timer = setTimeout(() => resolve("expired"), deps.authTimeoutMs);
  });
  const outcome = await Promise.race([admit(route), expired]).finally(() => clearTimeout(timer));

  if (outcome === "expired") return fail(4408, "auth timeout");
  if (outcome === null || dead) return;
  if ("code" in outcome) return fail(outcome.code, outcome.reason);
  session = new Session(ws, outcome.doc, contextFor(outcome.doc), outcome.role);
  for (const message of buffered.splice(0)) session.receive(message);
}
