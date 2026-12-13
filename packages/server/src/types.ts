import type { PersistenceAdapter } from "./persistence/types";

export type User = { id: string; name: string; role: "viewer" | "editor" | "agent" };

export type ServerOptions = {
  port?: number;
  persistence: PersistenceAdapter;
  authenticate: (token: string, docId: string) => Promise<User | null>;
  initialState?: (docId: string) => Promise<Uint8Array | null>;
  unloadAfterMs?: number;
  compactEvery?: number;
  maxPendingBytes?: number;
  authTimeoutMs?: number;
};

export type AgentspaceServer = {
  listen(): Promise<{ port: number }>;
  close(opts?: { compact?: boolean }): Promise<void>;
  flush(): Promise<void>;
};
