import type * as Y from "yjs";
import type { ConnectionStatus } from "../provider/status";
import { useEditorStore } from "../store/context";

export type DocumentState = {
  status: ConnectionStatus;
  title: string;
  ydoc: Y.Doc | null;
};

export function useDocument(): DocumentState {
  const status = useEditorStore((s) => s.status);
  const title = useEditorStore((s) => s.title);
  const ydoc = useEditorStore((s) => s.ydoc);
  return { status, title, ydoc };
}
