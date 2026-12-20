import { CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import type { Klass, LexicalNode } from "lexical";
import { HorizontalRuleNode } from "./horizontal-rule-node";
import { ImageNode } from "./image-node";

export * from "./horizontal-rule-node";
export * from "./image-node";
export { isSafeImageSrc } from "./image-src";

export const DOC_NODES: ReadonlyArray<Klass<LexicalNode>> = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  CodeNode,
  LinkNode,
  TableNode,
  TableRowNode,
  TableCellNode,
  HorizontalRuleNode,
  ImageNode,
];

export const BLOCK_NODE_TYPES: readonly string[] = [
  "paragraph",
  "heading",
  "quote",
  "list",
  "listitem",
  "code",
  "table",
  "tablerow",
  "tablecell",
  "horizontalrule",
  "image",
];
