import { readDoc } from "@agentspace/core";
import type { SerializedEditorState, SerializedLexicalNode } from "lexical";
import WebSocket from "ws";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { createServer } from "../../src/server";
import type { PersistenceAdapter } from "../../src/persistence/types";
import type { AgentspaceServer, User } from "../../src/types";

const USERS: Record<string, User> = {
  ed1: { id: "u1", name: "Ed One", role: "editor" },
  ed2: { id: "u2", name: "Ed Two", role: "editor" },
  view: { id: "u3", name: "Viewer", role: "viewer" },
  bot: { id: "u4", name: "Bot", role: "agent" },
};

export const testAuth = async (token: string): Promise<User | null> => {
  await new Promise((resolve) => setTimeout(resolve, 10));
  return USERS[token] ?? null;
};

export type TestClient = {
  ydoc: Y.Doc;
  provider: WebsocketProvider;
  closed: Promise<number>;
};

const open = new Set<WebsocketProvider>();

export async function connect(port: number, docId: string, token: string): Promise<TestClient> {
  const ydoc = new Y.Doc();
  const provider = new WebsocketProvider(`ws://127.0.0.1:${port}/sync`, docId, ydoc, {
    WebSocketPolyfill: WebSocket as unknown as typeof globalThis.WebSocket,
    params: { token },
    disableBc: true,
  });
  open.add(provider);
  const closed = new Promise<number>((resolve) =>
    provider.on("connection-close", (event) => resolve(event?.code ?? 0)),
  );
  await Promise.race([new Promise((r) => provider.once("sync", r)), closed]);
  return { ydoc, provider, closed };
}

export function disconnectAll(): void {
  for (const provider of open) provider.destroy();
  open.clear();
}

export async function startServer(
  persistence: PersistenceAdapter,
  extra: { compactEvery?: number } = {},
): Promise<{ server: AgentspaceServer; port: number }> {
  const server = createServer({ persistence, authenticate: testAuth, ...extra });
  const { port } = await server.listen();
  return { server, port };
}

export async function until(check: () => boolean | Promise<boolean>, ms = 1000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("condition not met in time");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export function textsOf(state: SerializedEditorState): string[] {
  const out: string[] = [];
  const walk = (node: SerializedLexicalNode & { text?: string; children?: SerializedLexicalNode[] }) => {
    if (typeof node.text === "string") out.push(node.text);
    node.children?.forEach(walk);
  };
  walk(state.root);
  return out;
}

export const docTexts = async (ydoc: Y.Doc): Promise<string[]> => textsOf(await readDoc(ydoc));
