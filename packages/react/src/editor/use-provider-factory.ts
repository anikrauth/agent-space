import type { Provider } from "@lexical/yjs";
import { useEffect, useMemo, useRef } from "react";
import type * as Y from "yjs";
import { useAgentspaceConfig } from "../provider/config";
import { createProviderFactory, type DestroyableProvider } from "../provider/provider-factory";
import { useEditorStore } from "../store/context";

type Created = { provider: DestroyableProvider; doc: Y.Doc | undefined };

export function useProviderFactory(token: string | null) {
  const { serverUrl } = useAgentspaceConfig();
  const setStatus = useEditorStore((s) => s.setStatus);
  const created = useRef<Created[]>([]);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (mounted.current) return;
        for (const { provider, doc } of created.current.splice(0)) {
          provider.destroy();
          doc?.destroy();
        }
      });
    };
  }, []);

  return useMemo(() => {
    if (token === null) return null;
    const factory = createProviderFactory({ serverUrl, token, onStatus: setStatus });
    return (id: string, docMap: Map<string, Y.Doc>): Provider => {
      const provider = factory(id, docMap);
      created.current.push({ provider, doc: docMap.get(id) });
      return provider;
    };
  }, [serverUrl, token, setStatus]);
}
