import { $isCodeNode } from "@lexical/code";
import { $isLinkNode, type LinkNode } from "@lexical/link";
import { ListNode } from "@lexical/list";
import { $isHeadingNode, $isQuoteNode } from "@lexical/rich-text";
import { $getNearestNodeOfType } from "@lexical/utils";
import {
  $findMatchingParent,
  $getSelection,
  $isRangeSelection,
  $isRootOrShadowRoot,
  type ElementNode,
  type LexicalNode,
  type RangeSelection,
} from "lexical";
import type { BlockKind, TextFormatKey, ToolbarState } from "../store/types";

export const TEXT_FORMATS: readonly TextFormatKey[] = [
  "bold",
  "italic",
  "underline",
  "strikethrough",
  "code",
  "highlight",
];

export type SelectionState = Pick<ToolbarState, "block" | "formats" | "isLink">;

const $topLevelElement = (anchor: LexicalNode): ElementNode | null => {
  const match = $findMatchingParent(anchor, (node) => {
    const parent = node.getParent();
    return parent !== null && $isRootOrShadowRoot(parent);
  });
  return match as ElementNode | null;
};

const $blockKind = (selection: RangeSelection): BlockKind => {
  const anchor = selection.anchor.getNode();
  const list = $getNearestNodeOfType(anchor, ListNode);
  if (list) return list.getListType();
  const element = $topLevelElement(anchor);
  if ($isHeadingNode(element)) return element.getTag() as BlockKind;
  if ($isQuoteNode(element)) return "quote";
  if ($isCodeNode(element)) return "code";
  return "paragraph";
};

export const $getSelectedLink = (): LinkNode | null => {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  return $findMatchingParent(selection.anchor.getNode(), $isLinkNode);
};

export const $getBlockKind = (): BlockKind | null => {
  const selection = $getSelection();
  return $isRangeSelection(selection) ? $blockKind(selection) : null;
};

export const $readSelectionState = (): SelectionState | null => {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  return {
    block: $blockKind(selection),
    formats: TEXT_FORMATS.filter((format) => selection.hasFormat(format)),
    isLink: $getSelectedLink() !== null,
  };
};
