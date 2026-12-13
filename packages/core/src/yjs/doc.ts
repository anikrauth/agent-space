import {
  $createParagraphNode,
  $getRoot,
  $parseSerializedNode,
  type LexicalEditor,
  type SerializedEditorState,
} from "lexical";
import * as Y from "yjs";
import { applyAsLocal, withScratchEditor } from "./headless";
import { setTitle } from "./meta";

const queues = new WeakMap<Y.Doc, Promise<unknown>>();

function serialize<T>(ydoc: Y.Doc, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(ydoc) ?? Promise.resolve()).then(task, task);
  queues.set(ydoc, run.catch(() => undefined));
  return run;
}

const snapshot = (editor: LexicalEditor): SerializedEditorState =>
  editor.getEditorState().toJSON();

export function readDoc(ydoc: Y.Doc): Promise<SerializedEditorState> {
  return withScratchEditor(ydoc, snapshot).then(({ result }) => result);
}

export function editDoc(
  ydoc: Y.Doc,
  fn: () => void,
  origin?: unknown,
): Promise<SerializedEditorState> {
  return serialize(ydoc, async () => {
    const clock = Y.getState(ydoc.store, ydoc.clientID);
    const { result, update } = await withScratchEditor(ydoc, (editor) => {
      editor.update(fn, { discrete: true });
      return snapshot(editor);
    });
    if (Y.getState(ydoc.store, ydoc.clientID) !== clock) {
      throw new Error("Y.Doc was written locally while editDoc was running");
    }
    applyAsLocal(ydoc, update, origin);
    return result;
  });
}

export async function createYDoc(init?: {
  title?: string;
  content?: SerializedEditorState;
}): Promise<Y.Doc> {
  const ydoc = new Y.Doc();
  const { update } = await withScratchEditor(ydoc, (editor) => {
    editor.update(
      () => {
        const root = $getRoot();
        root.clear();
        for (const child of init?.content?.root.children ?? []) {
          root.append($parseSerializedNode(child));
        }
        if (root.isEmpty()) root.append($createParagraphNode());
      },
      { discrete: true },
    );
  });
  applyAsLocal(ydoc, update);
  if (init?.title !== undefined) setTitle(ydoc, init.title);
  return ydoc;
}
