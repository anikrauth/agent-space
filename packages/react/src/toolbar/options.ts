import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  SquareCode,
  Strikethrough,
  Table,
  Underline,
  type LucideIcon,
} from "lucide-react";
import type { BlockKind, TextFormatKey } from "../store/types";

export const BLOCK_OPTIONS: ReadonlyArray<{ kind: BlockKind; label: string; icon: LucideIcon }> = [
  { kind: "paragraph", label: "Paragraph", icon: Pilcrow },
  { kind: "h1", label: "Heading 1", icon: Heading1 },
  { kind: "h2", label: "Heading 2", icon: Heading2 },
  { kind: "h3", label: "Heading 3", icon: Heading3 },
  { kind: "bullet", label: "Bulleted list", icon: List },
  { kind: "number", label: "Numbered list", icon: ListOrdered },
  { kind: "check", label: "Check list", icon: ListChecks },
  { kind: "quote", label: "Quote", icon: Quote },
  { kind: "code", label: "Code block", icon: SquareCode },
];

export const FORMAT_BUTTONS: ReadonlyArray<{
  format: TextFormatKey;
  label: string;
  icon: LucideIcon;
  shortcut: string;
}> = [
  { format: "bold", label: "Bold", icon: Bold, shortcut: "mod+b" },
  { format: "italic", label: "Italic", icon: Italic, shortcut: "mod+i" },
  { format: "underline", label: "Underline", icon: Underline, shortcut: "mod+u" },
  { format: "strikethrough", label: "Strikethrough", icon: Strikethrough, shortcut: "mod+shift+x" },
  { format: "code", label: "Inline code", icon: Code, shortcut: "mod+e" },
  { format: "highlight", label: "Highlight", icon: Highlighter, shortcut: "mod+shift+h" },
];

export const INSERT_ACTIONS: ReadonlyArray<{
  id: "link" | "image" | "hr" | "table";
  label: string;
  icon: LucideIcon;
}> = [
  { id: "link", label: "Link", icon: Link },
  { id: "image", label: "Image", icon: Image },
  { id: "hr", label: "Horizontal rule", icon: Minus },
  { id: "table", label: "Table", icon: Table },
];
