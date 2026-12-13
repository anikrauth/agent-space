import { render } from "@testing-library/react";
import { useContext, type ReactNode } from "react";
import type { StoreApi } from "zustand";
import { DocEditor } from "../../src/editor/doc-editor";
import { AgentspaceProvider } from "../../src/provider/agentspace-provider";
import { EditorStoreContext } from "../../src/store/context";
import type { EditorStore } from "../../src/store/types";
import { USER } from "./render";

const pending = () => new Promise<string>(() => undefined);

function StoreProbe({ onStore }: { onStore: (store: StoreApi<EditorStore>) => void }) {
  onStore(useContext(EditorStoreContext)!);
  return null;
}

export function renderInRoot(children: ReactNode) {
  let store: StoreApi<EditorStore> | undefined;
  const view = render(
    <AgentspaceProvider serverUrl="ws://127.0.0.1:1" getToken={pending}>
      <DocEditor.Root docId="offline-root" user={USER}>
        {children}
        <StoreProbe onStore={(value) => (store = value)} />
      </DocEditor.Root>
    </AgentspaceProvider>,
  );
  return { ...view, store: () => store! };
}
