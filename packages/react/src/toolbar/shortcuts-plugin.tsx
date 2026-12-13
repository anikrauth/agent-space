import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import { COMMAND_PRIORITY_NORMAL, KEY_DOWN_COMMAND } from "lexical";
import { useContext, useEffect } from "react";
import { EditorStoreContext } from "../store/context";
import { OPEN_LINK_POPOVER_COMMAND } from "./link-command";
import { matchShortcut } from "./match-shortcut";
import { isApple } from "./platform";
import { $getSelectedLink } from "./selection-state";
import { SHORTCUTS } from "./shortcuts";

export function ShortcutsPlugin() {
  const [editor] = useLexicalComposerContext();
  const store = useContext(EditorStoreContext)!;

  useEffect(
    () =>
      mergeRegister(
        editor.registerCommand(
          KEY_DOWN_COMMAND,
          (event) => {
            const shortcut = SHORTCUTS.find(({ keys }) => matchShortcut(keys, event, isApple()));
            if (!shortcut) return false;
            event.preventDefault();
            shortcut.run(editor);
            return true;
          },
          COMMAND_PRIORITY_NORMAL,
        ),
        editor.registerCommand(
          OPEN_LINK_POPOVER_COMMAND,
          () => {
            const url = editor.read(() => $getSelectedLink()?.getURL() ?? "");
            store.getState().openLinkPopover(url, "link");
            return true;
          },
          COMMAND_PRIORITY_NORMAL,
        ),
      ),
    [editor, store],
  );

  return null;
}
