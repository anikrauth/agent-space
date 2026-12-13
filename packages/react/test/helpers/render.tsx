import { render } from "@testing-library/react";
import type { LexicalEditor } from "lexical";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import type { ConnectionStatus } from "../../src/provider/status";
import { DocEditor } from "../../src/editor/doc-editor";
import type { EditorHandle } from "../../src/editor/handle";
import { useEditorStore } from "../../src/store/context";

export const USER = { id: "u1", name: "Ed One", color: "#2563eb" };

export type Sink = { status?: ConnectionStatus; handle?: EditorHandle };

type Options = { docId: string; token?: string; readOnly?: boolean; getToken?: () => Promise<string> };

function StatusProbe({ sink }: { sink: Sink }) {
  sink.status = useEditorStore((s) => s.status);
  return null;
}

export function renderEditor(url: string, options: Options) {
  const sink: Sink = {};
  const getToken = options.getToken ?? (() => Promise.resolve(options.token ?? "ed1"));
  const onReady = (handle: EditorHandle) => {
    sink.handle = handle;
  };
  const ui = ({ docId, readOnly }: Pick<Options, "docId" | "readOnly">) => (
    <AgentspaceProvider serverUrl={url} getToken={getToken}>
      <DocEditor.Root docId={docId} user={USER} readOnly={readOnly} onReady={onReady}>
        <DocEditor.Content />
        <StatusProbe sink={sink} />
      </DocEditor.Root>
    </AgentspaceProvider>
  );
  const result = render(ui(options));
  const content = () => result.container.querySelector<HTMLElement>(".as-content")!;
  const editor = () => (content() as unknown as { __lexicalEditor: LexicalEditor }).__lexicalEditor;
  return {
    ...result,
    sink,
    content,
    editor,
    rerenderWith: (next: Pick<Options, "docId" | "readOnly">) => result.rerender(ui(next)),
  };
}
