import { DOC_NODES } from "@agentspace/core";
import { LexicalCollaboration } from "@lexical/react/LexicalCollaborationContext";
import { LexicalComposer, type InitialConfigType } from "@lexical/react/LexicalComposer";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { EditorStoreContext } from "../store/context";
import { createEditorStore } from "../store/editor-store";
import { CursorsContext } from "./cursors-context";
import type { EditorHandle } from "./handle";
import { EditorPlugins, type EditorUser } from "./plugins";
import { theme } from "./theme";

export type DocEditorRootProps = {
  docId: string;
  user: EditorUser;
  readOnly?: boolean;
  className?: string;
  onReady?: (handle: EditorHandle) => void;
  children?: ReactNode;
};

const onError = (error: Error) => {
  console.error(error);
};

function RootForDoc({ docId, user, readOnly = false, className, onReady, children }: DocEditorRootProps) {
  const [store] = useState(() => createEditorStore(readOnly));
  const cursorsRef = useRef<HTMLDivElement>(null);
  const initialConfig: InitialConfigType = {
    namespace: "agentspace",
    nodes: [...DOC_NODES],
    theme,
    editorState: null,
    editable: false,
    onError,
  };

  return (
    <EditorStoreContext.Provider value={store}>
      <CursorsContext.Provider value={cursorsRef}>
        <LexicalCollaboration>
          <LexicalComposer initialConfig={initialConfig}>
            <section className={cn("as-editor", className)}>
              {children}
              <EditorPlugins docId={docId} user={user} readOnly={readOnly} onReady={onReady} />
            </section>
          </LexicalComposer>
        </LexicalCollaboration>
      </CursorsContext.Provider>
    </EditorStoreContext.Provider>
  );
}

export function Root(props: DocEditorRootProps) {
  return <RootForDoc key={`${props.docId}:${props.user.id}`} {...props} />;
}
