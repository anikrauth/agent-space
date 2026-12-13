// DEV ONLY: the token is the user id; there is no real authentication. Do not copy into production.

import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createYDoc } from "@agentspace/core";
import { createServer } from "@agentspace/server";
import { sqliteAdapter } from "@agentspace/server/sqlite";
import * as Y from "yjs";
import { USERS } from "../lib/users";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const filename = process.env.AGENTSPACE_DB
  ? process.env.AGENTSPACE_DB
  : process.env.AGENTSPACE_TEMP_DB === "1"
    ? join(mkdtempSync(join(tmpdir(), "agentspace-")), "test.sqlite")
    : join(root, ".data", "dev.sqlite");
mkdirSync(dirname(filename), { recursive: true });

const server = createServer({
  port: Number(process.env.AGENTSPACE_PORT ?? 4100),
  persistence: sqliteAdapter({ filename }),
  authenticate: async (token) => {
    const user = USERS.find((u) => u.id === token);
    return user ? { id: user.id, name: user.name, role: user.role } : null;
  },
  initialState: async () => Y.encodeStateAsUpdate(await createYDoc({ title: "Untitled" })),
});

const { port } = await server.listen();
console.warn("DEV ONLY: the token is the user id; there is no real authentication. Do not copy into production.");
console.log(`agentspace sync server on ws://localhost:${port}/sync (db: ${filename})`);

const stop = async () => {
  await server.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
