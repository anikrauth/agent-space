import { useMemo, type ReactNode } from "react";
import { AgentspaceContext } from "./config";

export type AgentspaceProviderProps = {
  serverUrl: string;
  getToken: () => Promise<string>;
  uploadImage?: (file: File) => Promise<string>;
  children: ReactNode;
};

export function AgentspaceProvider({ serverUrl, getToken, uploadImage, children }: AgentspaceProviderProps) {
  const config = useMemo(
    () => ({ serverUrl, getToken, uploadImage }),
    [serverUrl, getToken, uploadImage],
  );
  return <AgentspaceContext.Provider value={config}>{children}</AgentspaceContext.Provider>;
}
