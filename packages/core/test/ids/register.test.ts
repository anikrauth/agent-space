import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $parseSerializedNode,
  $setState,
  type ParagraphNode,
} from "lexical";
import { $createListItemNode, $createListNode, $isListNode } from "@lexical/list";
import { describe, expect, it } from "vitest";
import { createDocEditor } from "../../src/editor";
import { $getBlockId, blockIdState } from "../../src/ids/block-id-state";
import { isBlockId } from "../../src/ids/create-id";
import { registerBlockIds } from "../../src/ids/register";

const run = (editor: ReturnType<typeof createDocEditor>, fn: () => void) =>
  editor.update(fn, { discrete: true });

const idOf = (editor: ReturnType<typeof createDocEditor>, index: number) =>
  editor.getEditorState().read(() => {
    const node = $getRoot().getChildAtIndex(index);
    return node ? $getBlockId(node) : undefined;
  });

function para(text: string, id: string): ParagraphNode {
  const p = $createParagraphNode().append($createTextNode(text));
  return $setState(p, blockIdState, id);
}

function setup(...blocks: Array<[string, string]>) {
  const editor = createDocEditor();
  const off = registerBlockIds(editor);
  run(editor, () => $getRoot().append(...blocks.map(([t, id]) => para(t, id))));
  return { editor, off };
}

describe("registerBlockIds", () => {
  it("assigns ids to new blocks", () => {
    const editor = createDocEditor();
    registerBlockIds(editor);
    run(editor, () => $getRoot().append($createParagraphNode()));
    expect(isBlockId(idOf(editor, 0))).toBe(true);
  });

  it("split keeps id on first half", () => {
    const { editor } = setup(["hello world", "b_AAAAAAAA"]);
    run(editor, () => {
      const first = $getRoot().getFirstChild();
      const text = $isElementNode(first) ? first.getFirstChild() : null;
      if ($isTextNode(text)) text.select(5, 5);
      const selection = $getSelection();
      if ($isRangeSelection(selection)) selection.insertParagraph();
    });
    expect(idOf(editor, 0)).toBe("b_AAAAAAAA");
    expect(isBlockId(idOf(editor, 1))).toBe(true);
    expect(idOf(editor, 1)).not.toBe("b_AAAAAAAA");
  });

  it("merge keeps id of the first block", () => {
    const { editor } = setup(["a", "b_AAAAAAAA"], ["b", "b_BBBBBBBB"]);
    run(editor, () => {
      $getRoot().getLastChild()?.selectStart();
      const selection = $getSelection();
      if ($isRangeSelection(selection)) selection.deleteCharacter(true);
    });
    expect(editor.getEditorState().read(() => $getRoot().getChildrenSize())).toBe(1);
    expect(idOf(editor, 0)).toBe("b_AAAAAAAA");
  });

  it("paste before original keeps original id", () => {
    const { editor } = setup(["x", "b_AAAAAAAA"], ["y", "b_BBBBBBBB"]);
    run(editor, () => {
      const root = $getRoot();
      const a = root.getFirstChildOrThrow();
      const b = root.getLastChildOrThrow();
      const copy = $parseSerializedNode(b.exportJSON());
      if (!$isElementNode(copy)) throw new Error("expected element");
      copy.append($createTextNode("y"));
      a.insertBefore(copy);
    });
    expect(idOf(editor, 2)).toBe("b_BBBBBBBB");
    expect(isBlockId(idOf(editor, 0))).toBe(true);
    expect(idOf(editor, 0)).not.toBe("b_BBBBBBBB");
  });

  it("nested blocks get ids", () => {
    const editor = createDocEditor();
    registerBlockIds(editor);
    run(editor, () => {
      const list = $createListNode("bullet");
      list.append($createListItemNode().append($createTextNode("1")));
      list.append($createListItemNode().append($createTextNode("2")));
      $getRoot().append(list);
    });
    editor.getEditorState().read(() => {
      const list = $getRoot().getFirstChildOrThrow();
      if (!$isListNode(list)) throw new Error("expected list");
      expect(isBlockId($getBlockId(list))).toBe(true);
      for (const item of list.getChildren()) expect(isBlockId($getBlockId(item))).toBe(true);
    });
  });

  it("cleanup unregisters", () => {
    const editor = createDocEditor();
    registerBlockIds(editor)();
    run(editor, () => $getRoot().append($createParagraphNode()));
    expect(idOf(editor, 0)).toBeNull();
  });
});
