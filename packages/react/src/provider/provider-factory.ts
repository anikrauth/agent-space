import type { Provider } from "@lexical/yjs";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { statusFromClose, type ConnectionStatus } from "./status";
import { registerUndoFilter } from "./undo-filter";

export type ProviderFactoryOptions = {
  serverUrl: string;
  token: string;
  onStatus: (status: ConnectionStatus) => void;
};

export type DestroyableProvider = Provider & { destroy(): void };

export function createProviderFactory({ serverUrl, token, onStatus }: ProviderFactoryOptions) {
  return (id: string, docMap: Map<string, Y.Doc>): DestroyableProvider => {
    const doc = new Y.Doc();
    docMap.set(id, doc);
    registerUndoFilter(doc);
    const provider = new WebsocketProvider(`${serverUrl.replace(/\/+$/, "")}/sync`, id, doc, {
      connect: false,
      params: { token },
      shouldReconnect: (event) => statusFromClose(event.code).state !== "rejected",
      disableBc: true,
    });
    provider.on("status", ({ status }) => {
      if (status === "connecting") onStatus({ state: status });
    });
    provider.on("sync", (synced) => {
      if (synced) onStatus({ state: "connected" });
    });
    provider.on("connection-close", (event) => {
      onStatus(event ? statusFromClose(event.code) : { state: "disconnected" });
    });
    return provider as unknown as DestroyableProvider;
  };
}
