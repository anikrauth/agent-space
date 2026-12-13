import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  type LexicalNode,
} from "lexical";
import { $deepCopy } from "lexical";
import { $isElementNode } from "lexical";

export type Op =
  | { kind: "insert"; target: number; text: string }
  | { kind: "split"; target: number; offset: number }
  | { kind: "merge"; target: number }
  | { kind: "duplicate"; target: number; before: boolean }
  | { kind: "delete"; target: number };

function pick(target: number): LexicalNode | null {
  const children = $getRoot().getChildren();
  return children.length === 0 ? null : (children[target % children.length] ?? null);
}

function $split(target: number, offset: number): void {
  const node = pick(target);
  if (!node || !$isElementNode(node)) return;
  const text = node.getFirstDescendant();
  if ($isTextNode(text)) {
    const at = offset % (text.getTextContentSize() + 1);
    text.select(at, at);
  } else {
    node.selectStart();
  }
  const selection = $getSelection();
  if ($isRangeSelection(selection)) selection.insertParagraph();
}

function $merge(target: number): void {
  const children = $getRoot().getChildren();
  if (children.length < 2) return;
  const node = children[1 + (target % (children.length - 1))];
  if (!node || !$isElementNode(node)) return;
  node.selectStart();
  const selection = $getSelection();
  if ($isRangeSelection(selection)) selection.deleteCharacter(true);
}

function $duplicate(target: number, before: boolean): void {
  const node = pick(target);
  if (!node) return;
  const copy = $deepCopy(node);
  if (before) node.insertBefore(copy);
  else node.insertAfter(copy);
}

function $insert(target: number, text: string): void {
  const paragraph = $createParagraphNode().append($createTextNode(text));
  const node = pick(target);
  if (node) node.insertAfter(paragraph);
  else $getRoot().append(paragraph);
}

export function $applyOp(op: Op): void {
  switch (op.kind) {
    case "insert":
      return $insert(op.target, op.text);
    case "split":
      return $split(op.target, op.offset);
    case "merge":
      return $merge(op.target);
    case "duplicate":
      return $duplicate(op.target, op.before);
    case "delete":
      return pick(op.target)?.remove();
  }
}
