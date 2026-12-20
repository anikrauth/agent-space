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
    let last: ConnectionStatus["state"] | null = null;
    const emit = (status: ConnectionStatus) => {
      if (status.state === "disconnected" && last === "disconnected") return;
      last = status.state;
      onStatus(status);
    };
    const provider = new WebsocketProvider(`${serverUrl.replace(/\/+$/, "")}/sync`, id, doc, {
      connect: false,
      params: { token },
      shouldReconnect: (event) => statusFromClose(event.code).state !== "rejected",
      disableBc: true,
    });
    provider.on("status", ({ status }) => {
      if (status === "connecting" && last !== "disconnected") emit({ state: status });
    });
    provider.on("sync", (synced) => {
      if (synced) emit({ state: "connected" });
    });
    provider.on("connection-close", (event) => {
      emit(event ? statusFromClose(event.code) : { state: "disconnected" });
    });
    return provider as unknown as DestroyableProvider;
  };
}
