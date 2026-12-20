import { render } from "@testing-library/react";
import { useContext } from "react";
import type { StoreApi } from "zustand";
import type { LexicalEditor } from "lexical";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import type { ConnectionStatus } from "../../src/provider/status";
import { DocEditor } from "../../src/editor/doc-editor";
import { PresenceList } from "../../src/presence/presence-list";
import type { EditorHandle } from "../../src/editor/handle";
import { EditorStoreContext, useEditorStore } from "../../src/store/context";
import type { EditorStore } from "../../src/store/types";

export const USER = { id: "u1", name: "Ed One", color: "#2563eb" };

export type Sink = {
  status?: ConnectionStatus;
  handle?: EditorHandle;
  store?: StoreApi<EditorStore>;
};

type Options = {
  docId: string;
  token?: string;
  readOnly?: boolean;
  getToken?: () => Promise<string>;
  user?: typeof USER;
  strict?: boolean;
  uploadImage?: (file: File) => Promise<string>;
};

function StatusProbe({ sink }: { sink: Sink }) {
  sink.status = useEditorStore((s) => s.status);
  sink.store = useContext(EditorStoreContext)!;
  return null;
}

type Rerender = Pick<Options, "docId" | "readOnly" | "getToken" | "user">;

export function renderEditor(url: string, options: Options) {
  const sink: Sink = {};
  const initialGetToken = options.getToken ?? (() => Promise.resolve(options.token ?? "ed1"));
  const onReady = (handle: EditorHandle) => {
    sink.handle = handle;
  };
  const ui = ({ docId, readOnly, getToken = initialGetToken, user = USER }: Rerender) => (
    <AgentspaceProvider serverUrl={url} getToken={getToken} uploadImage={options.uploadImage}>
      <DocEditor.Root docId={docId} user={user} readOnly={readOnly} onReady={onReady}>
        <DocEditor.Toolbar />
        <PresenceList />
        <DocEditor.Content />
        <StatusProbe sink={sink} />
      </DocEditor.Root>
    </AgentspaceProvider>
  );
  const result = render(ui(options), { reactStrictMode: options.strict });
  const content = () => result.container.querySelector<HTMLElement>(".as-content")!;
  const editor = () => (content() as unknown as { __lexicalEditor: LexicalEditor }).__lexicalEditor;
  return {
    ...result,
    sink,
    content,
    editor,
    rerenderWith: (next: Rerender) => result.rerender(ui(next)),
  };
}
