import { $getRoot, RootNode, type LexicalEditor, type NodeKey } from "lexical";
import { $getBlockId } from "./block-id-state";
import { $ensureBlockIds, collectBlocks } from "./ensure-ids";

function $snapshotIds(): Map<NodeKey, string> {
  const map = new Map<NodeKey, string>();
  for (const node of collectBlocks($getRoot(), [])) {
    const id = $getBlockId(node);
    if (id !== null) map.set(node.getKey(), id);
  }
  return map;
}

export function registerBlockIds(editor: LexicalEditor): () => void {
  let prev: Map<NodeKey, string> = new Map();
  const offUpdate = editor.registerUpdateListener(({ editorState }) => {
    prev = editorState.read($snapshotIds);
  });
  const offTransform = editor.registerNodeTransform(RootNode, () => {
    $ensureBlockIds(prev);
  });
  return () => {
    offUpdate();
    offTransform();
  };
}
