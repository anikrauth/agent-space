import { createBinding, syncYjsChangesToLexical } from "@lexical/yjs";
import { $getRoot } from "lexical";
import * as Y from "yjs";
import { createDocEditor } from "../../src/editor";
import { $getBlockId } from "../../src/ids/block-id-state";
import { collectBlocks } from "../../src/ids/ensure-ids";
import { providerStub } from "../../src/yjs/provider-stub";

export async function rawIds(ydoc: Y.Doc): Promise<(string | null)[]> {
  const copy = new Y.Doc();
  const editor = createDocEditor();
  const binding = createBinding(editor, providerStub, "root", copy, new Map([["root", copy]]));
  binding.root.getSharedType().observeDeep(((events: Y.YEvent<Y.Text>[], tr: Y.Transaction) => {
    if (tr.origin === binding) return;
    syncYjsChangesToLexical(binding, providerStub, events, false, () => undefined);
  }) as never);
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(ydoc));
  for (let i = 0; i < 3; i++) {
    editor.update(() => undefined, { discrete: true });
    await Promise.resolve();
  }
  const ids = editor
    .getEditorState()
    .read(() => collectBlocks($getRoot(), []).map((node) => $getBlockId(node)));
  copy.destroy();
  return ids;
}
