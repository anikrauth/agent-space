import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { REDO_COMMAND, UNDO_COMMAND } from "lexical";
import { Redo2, Undo2 } from "lucide-react";
import { cn } from "../lib/cn";
import { PresenceList } from "../presence/presence-list";
import { useEditorStore } from "../store/context";
import { selectEditable } from "../store/editor-store";
import { BlockMenu } from "./block-menu";
import { toggleFormat } from "./commands";
import { withShortcut } from "./format-shortcut";
import { insertHandlers } from "./insert-handlers";
import { FORMAT_BUTTONS, INSERT_ACTIONS } from "./options";
import { ToolbarButton } from "./toolbar-button";

export type ToolbarProps = { className?: string };

export function Toolbar({ className }: ToolbarProps) {
  const [editor] = useLexicalComposerContext();
  const readOnly = useEditorStore((s) => s.readOnly);
  const editable = useEditorStore(selectEditable);
  const toolbar = useEditorStore((s) => s.toolbar);
  const openLinkPopover = useEditorStore((s) => s.openLinkPopover);
  if (readOnly) return null;
  const insert = insertHandlers(editor, openLinkPopover);

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className={cn("as-toolbar", className)}
      onMouseDown={(event) => event.preventDefault()}
    >
      <BlockMenu />
      <div role="group" aria-label="Text formatting" className="as-tb-group">
        {FORMAT_BUTTONS.map(({ format, label, icon, shortcut }) => (
          <ToolbarButton
            key={format}
            label={label}
            icon={icon}
            title={withShortcut(label, shortcut)}
            pressed={toolbar.formats.includes(format)}
            disabled={!editable}
            onClick={() => toggleFormat(editor, format)}
          />
        ))}
      </div>
      <div role="group" aria-label="Insert" className="as-tb-group">
        {INSERT_ACTIONS.map(({ id, label, icon }) => (
          <ToolbarButton
            key={id}
            label={label}
            icon={icon}
            active={id === "link" && toolbar.isLink}
            disabled={!editable}
            onClick={insert[id]}
          />
        ))}
      </div>
      <div role="group" aria-label="History" className="as-tb-group">
        <ToolbarButton
          label="Undo"
          icon={Undo2}
          disabled={!editable || !toolbar.canUndo}
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
        />
        <ToolbarButton
          label="Redo"
          icon={Redo2}
          disabled={!editable || !toolbar.canRedo}
          onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
        />
      </div>
      <PresenceList />
    </div>
  );
}
