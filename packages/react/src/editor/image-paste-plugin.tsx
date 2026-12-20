import { $createImageNode, isSafeImageSrc } from "@agentspace/core";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $insertNodeToNearestRoot } from "@lexical/utils";
import { COMMAND_PRIORITY_HIGH, PASTE_COMMAND, type LexicalEditor } from "lexical";
import { useEffect } from "react";
import { useAgentspaceConfig } from "../provider/config";
import { selectEditable } from "../store/editor-store";
import { useEditorStore } from "../store/context";

const imageFiles = (event: ClipboardEvent | InputEvent | KeyboardEvent): File[] => {
  const files = "clipboardData" in event ? event.clipboardData?.files : undefined;
  return Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
};

async function uploadAll(
  editor: LexicalEditor,
  files: File[],
  uploadImage: (file: File) => Promise<string>,
) {
  for (const file of files) {
    try {
      const src = await uploadImage(file);
      if (!isSafeImageSrc(src)) throw new Error(`Rejected unsafe image URL: ${src}`);
      if (!editor.isEditable()) return;
      editor.update(() => $insertNodeToNearestRoot($createImageNode({ src, alt: file.name })));
    } catch (error) {
      console.error(error);
    }
  }
}

export function ImagePastePlugin() {
  const [editor] = useLexicalComposerContext();
  const { uploadImage } = useAgentspaceConfig();
  const editable = useEditorStore(selectEditable);

  useEffect(() => {
    if (!uploadImage || !editable) return;
    return editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        const files = imageFiles(event);
        if (files.length === 0) return false;
        event.preventDefault();
        void uploadAll(editor, files, uploadImage);
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor, uploadImage, editable]);

  return null;
}
