import Database from "better-sqlite3";
import * as Y from "yjs";
import { filterAndSort, titleOf } from "./shared";
import type { DocSummary, PersistenceAdapter } from "./types";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS docs (
  doc_id TEXT PRIMARY KEY,
  snapshot BLOB,
  title TEXT,
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id TEXT,
  data BLOB
);
CREATE INDEX IF NOT EXISTS updates_doc_id ON updates (doc_id);
`;

const TOUCH = `INSERT INTO docs (doc_id, snapshot, title, updated_at) VALUES (?, NULL, 'Untitled', ?)
  ON CONFLICT (doc_id) DO UPDATE SET updated_at = excluded.updated_at`;

const SNAPSHOT = `INSERT INTO docs (doc_id, snapshot, title, updated_at) VALUES (?, ?, ?, ?)
  ON CONFLICT (doc_id) DO UPDATE SET snapshot = excluded.snapshot, title = excluded.title,
  updated_at = excluded.updated_at`;

export function sqliteAdapter({ filename }: { filename: string }): PersistenceAdapter {
  const db = new Database(filename);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  const getSnapshot = db.prepare("SELECT snapshot FROM docs WHERE doc_id = ?");
  const getUpdates = db.prepare("SELECT data FROM updates WHERE doc_id = ? ORDER BY id");
  const insertUpdate = db.prepare("INSERT INTO updates (doc_id, data) VALUES (?, ?)");
  const deleteUpdates = db.prepare("DELETE FROM updates WHERE doc_id = ?");
  const touch = db.prepare(TOUCH);
  const putSnapshot = db.prepare(SNAPSHOT);
  const listAll = db.prepare("SELECT doc_id AS docId, title, updated_at AS updatedAt FROM docs");
  const append = db.transaction((docId: string, data: Buffer) => {
    insertUpdate.run(docId, data);
    touch.run(docId, Date.now());
  });
  const replace = db.transaction((docId: string, data: Buffer, title: string) => {
    putSnapshot.run(docId, data, title, Date.now());
    deleteUpdates.run(docId);
  });
  return {
    async load(docId) {
      const row = getSnapshot.get(docId) as { snapshot: Buffer | null } | undefined;
      const rows = getUpdates.all(docId) as { data: Buffer }[];
      const parts = [...(row?.snapshot ? [row.snapshot] : []), ...rows.map((r) => r.data)];
      return parts.length === 0 ? null : Y.mergeUpdates(parts.map((p) => new Uint8Array(p)));
    },
    async appendUpdate(docId, update) {
      append(docId, Buffer.from(update));
    },
    async compact(docId, snapshot) {
      replace(docId, Buffer.from(snapshot), titleOf(snapshot));
    },
    async list(query) {
      return filterAndSort(listAll.all() as DocSummary[], query);
    },
    async close() {
      db.close();
    },
  };
}
