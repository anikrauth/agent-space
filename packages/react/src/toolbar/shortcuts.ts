import type { LexicalEditor } from "lexical";
import type { BlockKind } from "../store/types";
import { $setBlock } from "./commands";
import { $getBlockKind } from "./selection-state";
import { OPEN_LINK_POPOVER_COMMAND } from "./link-command";

export type Shortcut = { keys: string; run: (editor: LexicalEditor) => void };

const setBlock = (kind: BlockKind) => (editor: LexicalEditor) => {
  editor.update(() => $setBlock(kind));
};

const toggleBlock = (kind: BlockKind) => (editor: LexicalEditor) => {
  editor.update(() => $setBlock($getBlockKind() === kind ? "paragraph" : kind));
};

export const SHORTCUTS: ReadonlyArray<Shortcut> = [
  { keys: "mod+k", run: (editor) => editor.dispatchCommand(OPEN_LINK_POPOVER_COMMAND, undefined) },
  { keys: "mod+alt+1", run: setBlock("h1") },
  { keys: "mod+alt+2", run: setBlock("h2") },
  { keys: "mod+alt+3", run: setBlock("h3") },
  { keys: "mod+alt+0", run: setBlock("paragraph") },
  { keys: "mod+shift+7", run: toggleBlock("number") },
  { keys: "mod+shift+8", run: toggleBlock("bullet") },
  { keys: "mod+shift+9", run: toggleBlock("check") },
];
