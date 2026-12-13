import { readDoc } from "@agentspace/core";
import type { SerializedEditorState, SerializedLexicalNode } from "lexical";
import WebSocket from "ws";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";

const open = new Set<WebsocketProvider>();

export async function connect(url: string, docId: string, token = "ed2"): Promise<Y.Doc> {
  const ydoc = new Y.Doc();
  const provider = new WebsocketProvider(`${url}/sync`, docId, ydoc, {
    WebSocketPolyfill: WebSocket as unknown as typeof globalThis.WebSocket,
    params: { token },
    disableBc: true,
  });
  open.add(provider);
  await new Promise((resolve) => provider.once("sync", resolve));
  return ydoc;
}

export async function connectPresence(
  url: string,
  docId: string,
  state: { name: string; color: string },
  token = "ed2",
): Promise<WebsocketProvider> {
  const provider = new WebsocketProvider(`${url}/sync`, docId, new Y.Doc(), {
    WebSocketPolyfill: WebSocket as unknown as typeof globalThis.WebSocket,
    params: { token },
    disableBc: true,
  });
  open.add(provider);
  provider.awareness.setLocalState(state);
  await new Promise((resolve) => provider.once("sync", resolve));
  return provider;
}

export function disconnectAll(): void {
  for (const provider of open) provider.destroy();
  open.clear();
}

export async function until(check: () => boolean | Promise<boolean>, ms = 2000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("condition not met in time");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const text = (value: string) => ({
  type: "text",
  version: 1,
  text: value,
  format: 0,
  detail: 0,
  mode: "normal",
  style: "",
});

const element = (type: string, children: unknown[], extra: Record<string, unknown> = {}) => ({
  type,
  version: 1,
  children,
  direction: null,
  format: "",
  indent: 0,
  ...extra,
});

export function paragraphs(...texts: string[]): SerializedEditorState {
  const children = texts.map((t) =>
    element("paragraph", [text(t)], { textFormat: 0, textStyle: "" }),
  );
  return { root: element("root", children) } as unknown as SerializedEditorState;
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
