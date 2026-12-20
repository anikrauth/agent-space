import { createYDoc } from "@agentspace/core";
import { createServer, memoryAdapter } from "@agentspace/server";
import type { AgentspaceServer, User } from "@agentspace/server";
import type { SerializedEditorState } from "lexical";
import * as Y from "yjs";

const USERS: Record<string, User> = {
  ed1: { id: "u1", name: "Ed One", role: "editor" },
  ed2: { id: "u2", name: "Ed Two", role: "editor" },
  view: { id: "u3", name: "Viewer", role: "viewer" },
};

type Seed = SerializedEditorState | ((docId: string) => SerializedEditorState | undefined);

export async function startTestServer(
  opts: { seed?: Seed; port?: number } = {},
): Promise<{ url: string; close(): Promise<void>; server: AgentspaceServer }> {
  const { seed, port: requestedPort } = opts;
  const server = createServer({
    port: requestedPort,
    persistence: memoryAdapter(),
    authenticate: async (token) => USERS[token] ?? null,
    initialState: async (docId) => {
      const content = typeof seed === "function" ? seed(docId) : seed;
      return content ? Y.encodeStateAsUpdate(await createYDoc({ content })) : null;
    },
  });
  const { port } = await server.listen();
  return { url: `ws://127.0.0.1:${port}`, close: () => server.close(), server };
}
