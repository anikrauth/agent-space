import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect, useRef } from "react";
import { useEditorStore } from "../store/context";
import { selectEditable } from "../store/editor-store";
import { createEditorHandle, type EditorHandle } from "./handle";

type EditorStatePluginProps = {
  readOnly: boolean;
  onReady?: (handle: EditorHandle) => void;
};

export function EditorStatePlugin({ readOnly, onReady }: EditorStatePluginProps) {
  const [editor] = useLexicalComposerContext();
  const connected = useEditorStore((s) => s.status.state === "connected");
  const editable = useEditorStore(selectEditable);
  const setReadOnly = useEditorStore((s) => s.setReadOnly);
  const setHandle = useEditorStore((s) => s.setHandle);
  const ready = useRef(false);

  useEffect(() => setReadOnly(readOnly), [readOnly, setReadOnly]);
  useEffect(() => editor.setEditable(editable), [editor, editable]);

  useEffect(() => {
    if (!connected || ready.current) return;
    ready.current = true;
    const handle = createEditorHandle(editor);
    setHandle(handle);
    onReady?.(handle);
  }, [editor, connected, onReady, setHandle]);

  return null;
}
