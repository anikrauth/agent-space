import { createContext, useContext } from "react";

export type AgentspaceConfig = {
  serverUrl: string;
  getToken: () => Promise<string>;
  uploadImage?: (file: File) => Promise<string>;
};

export const AgentspaceContext = createContext<AgentspaceConfig | null>(null);

export function useAgentspaceConfig(): AgentspaceConfig {
  const config = useContext(AgentspaceContext);
  if (!config) throw new Error("useAgentspaceConfig must be used within an AgentspaceProvider");
  return config;
}
