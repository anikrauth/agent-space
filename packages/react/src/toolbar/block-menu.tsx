import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { cn } from "../lib/cn";
import { useDismiss } from "../lib/use-dismiss";
import { useEditorStore } from "../store/context";
import { selectEditable } from "../store/editor-store";
import { $setBlock } from "./commands";
import { BLOCK_OPTIONS } from "./options";

export function BlockMenu() {
  const [editor] = useLexicalComposerContext();
  const block = useEditorStore((s) => s.toolbar.block);
  const editable = useEditorStore(selectEditable);
  const open = useEditorStore((s) => s.blockMenuOpen);
  const setOpen = useEditorStore((s) => s.setBlockMenuOpen);
  const close = useEditorStore((s) => s.closeBlockMenu);
  const container = useRef<HTMLDivElement>(null);
  useDismiss(container, open, close);
  const current = BLOCK_OPTIONS.find((option) => option.kind === block) ?? BLOCK_OPTIONS[0]!;
  const CurrentIcon = current.icon;

  return (
    <div ref={container} className="as-block-menu">
      <button
        type="button"
        className="as-tb-button as-block-trigger"
        aria-label={`Block type: ${current.label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={!editable}
        onClick={() => setOpen(!open)}
      >
        <CurrentIcon size={16} />
        <span>{current.label}</span>
        <ChevronDown size={14} />
      </button>
      {open && editable && (
        <ul role="listbox" aria-label="Block type" className="as-block-list">
          {BLOCK_OPTIONS.map(({ kind, label, icon: Icon }) => (
            <li key={kind} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={kind === block}
                className={cn("as-block-option", kind === block && "as-active")}
                onClick={() => {
                  editor.update(() => $setBlock(kind));
                  close();
                }}
              >
                <Icon size={16} />
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
