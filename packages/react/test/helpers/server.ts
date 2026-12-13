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

export async function startTestServer(
  opts: { seed?: SerializedEditorState } = {},
): Promise<{ url: string; close(): Promise<void>; server: AgentspaceServer }> {
  const seed = opts.seed;
  const server = createServer({
    persistence: memoryAdapter(),
    authenticate: async (token) => USERS[token] ?? null,
    initialState: async () =>
      seed ? Y.encodeStateAsUpdate(await createYDoc({ content: seed })) : null,
  });
  const { port } = await server.listen();
  return { url: `ws://127.0.0.1:${port}`, close: () => server.close(), server };
}
