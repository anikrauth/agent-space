import {
  createBinding,
  syncLexicalUpdateToYjs,
  syncYjsChangesToLexical,
} from "@lexical/yjs";
import type { LexicalEditor } from "lexical";
import * as Y from "yjs";
import { createDocEditor } from "../editor";
import { registerBlockIds } from "../ids/register";
import { CONTENT_KEY } from "./keys";
import { providerStub } from "./provider-stub";

const noop = (): void => undefined;

export async function settle(editor: LexicalEditor): Promise<void> {
  for (let i = 0; i < 3; i++) {
    editor.update(noop, { discrete: true });
    await Promise.resolve();
  }
}

export async function withScratchEditor<T>(
  source: Y.Doc,
  fn: (editor: LexicalEditor) => T | Promise<T>,
): Promise<{ result: T; update: Uint8Array }> {
  const scratch = new Y.Doc();
  const editor = createDocEditor();
  const offIds = registerBlockIds(editor);
  const docMap = new Map([[CONTENT_KEY, scratch]]);
  const binding = createBinding(editor, providerStub, CONTENT_KEY, scratch, docMap);
  const shared = binding.root.getSharedType();
  const onYjs = (events: Y.YEvent<Y.XmlText>[], transaction: Y.Transaction) => {
    if (transaction.origin === binding) return;
    const textEvents = events as unknown as Y.YEvent<Y.Text>[];
    syncYjsChangesToLexical(binding, providerStub, textEvents, false, noop);
  };
  shared.observeDeep(onYjs as never);
  const offUpdate = editor.registerUpdateListener((payload) => {
    const { prevEditorState, editorState, dirtyElements, dirtyLeaves } = payload;
    const { normalizedNodes, tags } = payload;
    syncLexicalUpdateToYjs(
      binding,
      providerStub,
      prevEditorState,
      editorState,
      dirtyElements,
      dirtyLeaves,
      normalizedNodes,
      tags,
    );
  });
  try {
    Y.applyUpdate(scratch, Y.encodeStateAsUpdate(source));
    scratch.clientID = source.clientID;
    await settle(editor);
    const result = await fn(editor);
    await settle(editor);
    return { result, update: Y.encodeStateAsUpdate(scratch, Y.encodeStateVector(source)) };
  } finally {
    offUpdate();
    shared.unobserveDeep(onYjs as never);
    offIds();
    scratch.destroy();
  }
}

export function applyAsLocal(target: Y.Doc, update: Uint8Array, origin?: unknown): void {
  const own = target.clientID;
  target.clientID = Math.floor(Math.random() * 0xffffffff);
  try {
    Y.applyUpdate(target, update, origin);
  } finally {
    target.clientID = own;
  }
}
