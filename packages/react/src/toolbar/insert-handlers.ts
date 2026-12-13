import type { LexicalEditor } from "lexical";
import type { LinkKind } from "../store/types";
import { insertHorizontalRule, insertTable } from "./commands";
import { OPEN_LINK_POPOVER_COMMAND } from "./link-command";
import type { INSERT_ACTIONS } from "./options";

type InsertId = (typeof INSERT_ACTIONS)[number]["id"];

export const insertHandlers = (
  editor: LexicalEditor,
  openLinkPopover: (url: string, kind: LinkKind) => void,
): Record<InsertId, () => void> => ({
  link: () => editor.dispatchCommand(OPEN_LINK_POPOVER_COMMAND, undefined),
  image: () => openLinkPopover("", "image"),
  hr: () => insertHorizontalRule(editor),
  table: () => insertTable(editor, { rows: 3, columns: 3 }),
});
