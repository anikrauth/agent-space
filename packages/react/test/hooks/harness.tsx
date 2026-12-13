import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import { DocEditor } from "../../src/editor/doc-editor";
import type { EditorHandle } from "../../src/editor/handle";
import { USER } from "../helpers/render";

type Options = {
  url: string;
  docId: string;
  onReady?: (handle: EditorHandle) => void;
  strict?: boolean;
};

export function renderRoot(children: ReactNode, { url, docId, onReady, strict }: Options) {
  return render(
    <AgentspaceProvider serverUrl={url} getToken={() => Promise.resolve("ed1")}>
      <DocEditor.Root docId={docId} user={USER} onReady={onReady}>
        {children}
      </DocEditor.Root>
    </AgentspaceProvider>,
    { reactStrictMode: strict },
  );
}
