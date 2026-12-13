import { $createHorizontalRuleNode, $createImageNode } from "@agentspace/core";
import { $createCodeNode } from "@lexical/code";
import { $insertList, $removeList } from "@lexical/list";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { TOGGLE_LINK_COMMAND } from "@lexical/link";
import { INSERT_TABLE_COMMAND } from "@lexical/table";
import { $insertNodeToNearestRoot } from "@lexical/utils";
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
  type LexicalEditor,
} from "lexical";
import type { BlockKind, TextFormatKey } from "../store/types";
import { $getBlockKind } from "./selection-state";

const isListKind = (kind: BlockKind | null) =>
  kind === "bullet" || kind === "number" || kind === "check";

export function $setBlock(kind: BlockKind): void {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  if (isListKind($getBlockKind())) $removeList();
  switch (kind) {
    case "bullet":
    case "number":
    case "check":
      return $insertList(kind);
    case "h1":
    case "h2":
    case "h3":
      return $setBlocksType(selection, () => $createHeadingNode(kind));
    case "quote":
      return $setBlocksType(selection, $createQuoteNode);
    case "code":
      return $setBlocksType(selection, $createCodeNode);
    case "paragraph":
      return $setBlocksType(selection, $createParagraphNode);
  }
}

export const toggleFormat = (editor: LexicalEditor, format: TextFormatKey): void => {
  editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
};

export const insertImage = (editor: LexicalEditor, init: { src: string; alt: string }): void => {
  if (!editor.isEditable()) return;
  editor.update(() => {
    $insertNodeToNearestRoot($createImageNode(init));
  });
};

export const insertHorizontalRule = (editor: LexicalEditor): void => {
  if (!editor.isEditable()) return;
  editor.update(() => {
    $insertNodeToNearestRoot($createHorizontalRuleNode());
  });
};

export const insertTable = (
  editor: LexicalEditor,
  size: { rows: number; columns: number },
): void => {
  editor.dispatchCommand(INSERT_TABLE_COMMAND, {
    rows: String(size.rows),
    columns: String(size.columns),
  });
};

export const applyLink = (editor: LexicalEditor, url: string | null): void => {
  editor.dispatchCommand(TOGGLE_LINK_COMMAND, url);
};
