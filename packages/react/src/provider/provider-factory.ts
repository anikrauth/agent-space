import type { Provider } from "@lexical/yjs";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { statusFromClose, type ConnectionStatus } from "./status";
import { registerUndoFilter } from "./undo-filter";

export type ProviderFactoryOptions = {
  serverUrl: string;
  token: string;
  getToken: () => Promise<string>;
  onStatus: (status: ConnectionStatus) => void;
};

export type DestroyableProvider = Provider & { destroy(): void };

export function createProviderFactory({ serverUrl, token, getToken, onStatus }: ProviderFactoryOptions) {
  return (id: string, docMap: Map<string, Y.Doc>): DestroyableProvider => {
    const doc = new Y.Doc();
    docMap.set(id, doc);
    registerUndoFilter(doc);
    let last: ConnectionStatus["state"] | null = null;
    let used = token;
    let synced = false;
    let alive = true;
    const retried = new Set<string>();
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
    const refresh = () =>
      getToken().then(
        (fresh) => {
          provider.params = { token: fresh };
          return fresh;
        },
        () => null,
      );
    const retryRejected = () => {
      emit({ state: "disconnected" });
      const rejected = used;
      retried.add(rejected);
      refresh().then((fresh) => {
        if (!alive) return;
        if (fresh === null || fresh === rejected) emit({ state: "rejected", code: 4401 });
        else provider.connect();
      });
    };
    provider.on("status", ({ status }) => {
      if (status !== "connecting") return;
      used = String(provider.params.token);
      if (last !== "disconnected") emit({ state: status });
    });
    provider.on("sync", (isSynced) => {
      if (!isSynced) return;
      synced = true;
      emit({ state: "connected" });
    });
    provider.on("connection-close", (event) => {
      if (event?.code === 4401 && synced && !retried.has(used)) return retryRejected();
      const status = event ? statusFromClose(event.code) : { state: "disconnected" as const };
      emit(status);
      if (status.state !== "rejected") void refresh();
    });
    const destroy = provider.destroy.bind(provider);
    provider.destroy = () => {
      alive = false;
      destroy();
    };
    return provider as unknown as DestroyableProvider;
  };
}
