import type { Provider } from "@lexical/yjs";
import { useEffect, useMemo, useRef } from "react";
import type { WebsocketProvider } from "y-websocket";
import type * as Y from "yjs";
import { watchTitle } from "../hooks/watch-title";
import { watchPresence } from "../presence/watch-presence";
import { useAgentspaceConfig } from "../provider/config";
import { createProviderFactory, type DestroyableProvider } from "../provider/provider-factory";
import { useEditorStore } from "../store/context";

type Created = { provider: DestroyableProvider; doc: Y.Doc | undefined };

export function useProviderFactory(token: string | null) {
  const { serverUrl, getToken } = useAgentspaceConfig();
  const setStatus = useEditorStore((s) => s.setStatus);
  const setPresence = useEditorStore((s) => s.setPresence);
  const setTitle = useEditorStore((s) => s.setTitle);
  const setYdoc = useEditorStore((s) => s.setYdoc);
  const created = useRef<Created[]>([]);
  const mounted = useRef(false);
  const latestGetToken = useRef(getToken);
  latestGetToken.current = getToken;

  useEffect(() => {
    const live = created.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (mounted.current) return;
        for (const { provider, doc } of live.splice(0)) {
          provider.destroy();
          doc?.destroy();
        }
      });
    };
  }, []);

  return useMemo(() => {
    if (token === null) return null;
    const factory = createProviderFactory({
      serverUrl,
      token,
      getToken: () => latestGetToken.current(),
      onStatus: setStatus,
    });
    return (id: string, docMap: Map<string, Y.Doc>): Provider => {
      const provider = factory(id, docMap);
      watchPresence(provider as unknown as WebsocketProvider, setPresence);
      const doc = docMap.get(id);
      if (doc) {
        setYdoc(doc);
        watchTitle(doc, setTitle);
      }
      created.current.push({ provider, doc });
      return provider;
    };
  }, [serverUrl, token, setStatus, setPresence, setTitle, setYdoc]);
}
