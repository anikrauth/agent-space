import { useMemo, type ReactNode } from "react";
import { AgentspaceContext } from "./config";

export type AgentspaceProviderProps = {
  serverUrl: string;
  getToken: () => Promise<string>;
  children: ReactNode;
};

export function AgentspaceProvider({ serverUrl, getToken, children }: AgentspaceProviderProps) {
  const config = useMemo(() => ({ serverUrl, getToken }), [serverUrl, getToken]);
  return <AgentspaceContext.Provider value={config}>{children}</AgentspaceContext.Provider>;
}
