import { $getBlockId, collectBlocks } from "@agentspace/core";
import { $getRoot, type LexicalEditor } from "lexical";

export type EditorHandle = {
  focus(): void;
  scrollToBlock(id: string): boolean;
  getBlockIds(): string[];
};

const readBlocks = (editor: LexicalEditor) =>
  editor.getEditorState().read(() =>
    collectBlocks($getRoot(), []).flatMap((node) => {
      const id = $getBlockId(node);
      return id === null ? [] : [{ id, key: node.getKey() }];
    }),
  );

export function createEditorHandle(editor: LexicalEditor): EditorHandle {
  return {
    focus: () => editor.focus(),
    getBlockIds: () => readBlocks(editor).map((block) => block.id),
    scrollToBlock: (id) => {
      const block = readBlocks(editor).find((b) => b.id === id);
      const element = block ? editor.getElementByKey(block.key) : null;
      if (!element) return false;
      element.scrollIntoView({ block: "center", behavior: "smooth" });
      return true;
    },
  };
}
