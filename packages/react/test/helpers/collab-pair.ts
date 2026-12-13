import { DOC_NODES } from "@agentspace/core";
import {
  createBinding,
  createUndoManager,
  syncLexicalUpdateToYjs,
  syncYjsChangesToLexical,
  type Provider,
} from "@lexical/yjs";
import { $getRoot, createEditor, type LexicalEditor } from "lexical";
import * as Y from "yjs";

const noop = (): void => undefined;
const REMOTE = Symbol("remote");

const provider: Provider = {
  awareness: {
    getLocalState: () => null,
    getStates: () => new Map(),
    off: noop,
    on: noop,
    setLocalState: noop,
    setLocalStateField: noop,
  },
  connect: noop,
  disconnect: noop,
  off: noop,
  on: noop,
};

export type Peer = {
  doc: Y.Doc;
  editor: LexicalEditor;
  undoManager: Y.UndoManager;
  text(): string;
  edit(fn: () => void): Promise<void>;
};

export function createPeer(clientID: number): Peer {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  const editor = createEditor({
    namespace: "agentspace",
    nodes: [...DOC_NODES],
    onError: (error) => {
      throw error;
    },
  });
  const binding = createBinding(editor, provider, "root", doc, new Map([["root", doc]]));
  const shared = binding.root.getSharedType();
  const undoManager = createUndoManager(binding, shared);
  shared.observeDeep(((events: Y.YEvent<Y.Text>[], transaction: Y.Transaction) => {
    if (transaction.origin === binding) return;
    const fromUndo = transaction.origin instanceof Y.UndoManager;
    syncYjsChangesToLexical(binding, provider, events, fromUndo, noop);
  }) as never);
  editor.registerUpdateListener((payload) => {
    syncLexicalUpdateToYjs(
      binding,
      provider,
      payload.prevEditorState,
      payload.editorState,
      payload.dirtyElements,
      payload.dirtyLeaves,
      payload.normalizedNodes,
      payload.tags,
    );
  });
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      editor.update(noop, { discrete: true });
      await Promise.resolve();
    }
  };
  return {
    doc,
    editor,
    undoManager,
    text: () => editor.getEditorState().read(() => $getRoot().getTextContent()),
    edit: async (fn) => {
      editor.update(fn, { discrete: true });
      await settle();
    },
  };
}

export function link(a: Peer, b: Peer): () => Promise<void> {
  const forward = (to: Peer) => (update: Uint8Array, origin: unknown) => {
    if (origin !== REMOTE) Y.applyUpdate(to.doc, update, REMOTE);
  };
  Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc), REMOTE);
  Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b.doc), REMOTE);
  a.doc.on("update", forward(b));
  b.doc.on("update", forward(a));
  return async () => {
    for (const peer of [a, b]) {
      for (let i = 0; i < 3; i++) {
        peer.editor.update(noop, { discrete: true });
        await Promise.resolve();
      }
    }
  };
}
