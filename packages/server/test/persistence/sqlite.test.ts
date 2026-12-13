import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sqliteAdapter } from "../../src/persistence/sqlite";
import { runAdapterContract } from "./contract";

runAdapterContract("sqlite", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agentspace-"));
  const filename = join(dir, "test.db");
  const adapter = sqliteAdapter({ filename });
  const reader = new Database(filename, { readonly: true });
  const count = reader.prepare("SELECT COUNT(*) AS n FROM updates WHERE doc_id = ?");
  return {
    adapter,
    updateCount: (docId) => (count.get(docId) as { n: number }).n,
    cleanup: async () => {
      reader.close();
      await adapter.close?.();
      rmSync(dir, { recursive: true, force: true });
    },
  };
});
