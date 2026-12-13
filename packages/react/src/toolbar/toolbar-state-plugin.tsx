import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import { CAN_REDO_COMMAND, CAN_UNDO_COMMAND, COMMAND_PRIORITY_LOW } from "lexical";
import { useContext, useEffect } from "react";
import { EditorStoreContext } from "../store/context";
import type { ToolbarState } from "../store/types";
import { $readSelectionState } from "./selection-state";

const same = (a: ToolbarState, b: ToolbarState): boolean =>
  a.block === b.block &&
  a.isLink === b.isLink &&
  a.canUndo === b.canUndo &&
  a.canRedo === b.canRedo &&
  a.formats.length === b.formats.length &&
  a.formats.every((format, i) => format === b.formats[i]);

export function ToolbarStatePlugin() {
  const [editor] = useLexicalComposerContext();
  const store = useContext(EditorStoreContext)!;

  useEffect(() => {
    const patch = (next: Partial<ToolbarState>) => {
      const current = store.getState().toolbar;
      const merged = { ...current, ...next };
      if (!same(current, merged)) store.getState().setToolbar(merged);
    };
    const history = (key: "canUndo" | "canRedo") => (value: boolean) => {
      patch({ [key]: value });
      return false;
    };
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        const selection = editorState.read($readSelectionState);
        if (selection) patch(selection);
      }),
      editor.registerCommand(CAN_UNDO_COMMAND, history("canUndo"), COMMAND_PRIORITY_LOW),
      editor.registerCommand(CAN_REDO_COMMAND, history("canRedo"), COMMAND_PRIORITY_LOW),
    );
  }, [editor, store]);

  return null;
}
