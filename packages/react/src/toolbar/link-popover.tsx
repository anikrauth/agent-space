import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useRef, type KeyboardEvent } from "react";
import { cn } from "../lib/cn";
import { useDismiss } from "../lib/use-dismiss";
import { validateImageUrl, validateUrl } from "../lib/validate-url";
import { useEditorStore } from "../store/context";
import { applyLink, insertImage } from "./commands";

export type LinkPopoverProps = { className?: string };

export function LinkPopover({ className }: LinkPopoverProps) {
  const [editor] = useLexicalComposerContext();
  const popover = useEditorStore((s) => s.linkPopover);
  const setLinkPopover = useEditorStore((s) => s.setLinkPopover);
  const close = useEditorStore((s) => s.closeLinkPopover);
  const dialog = useRef<HTMLDivElement>(null);
  useDismiss(dialog, popover.open, close);
  if (!popover.open) return null;

  const isImage = popover.kind === "image";
  const label = isImage ? "Image URL" : "Link URL";
  const { url } = popover;
  const invalid = url !== "" && !(isImage ? validateImageUrl(url) : validateUrl(url));

  const submit = () => {
    if (!editor.isEditable() || invalid || (isImage && url === "")) return;
    if (isImage) insertImage(editor, { src: url, alt: "" });
    else applyLink(editor, url === "" ? null : url);
    close();
    editor.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
      editor.focus();
    }
  };

  return (
    <div ref={dialog} role="dialog" aria-label={label} className={cn("as-link-popover", className)}>
      <input
        type="text"
        inputMode="url"
        className="as-link-input"
        aria-label={label}
        aria-invalid={invalid}
        placeholder={isImage ? "https://example.com/image.png" : "https://example.com"}
        value={url}
        autoFocus
        onChange={(event) => setLinkPopover({ ...popover, url: event.target.value })}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
