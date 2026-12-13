export type DocSummary = { docId: string; title: string; updatedAt: number };

export interface PersistenceAdapter {
  load(docId: string): Promise<Uint8Array | null>;
  appendUpdate(docId: string, update: Uint8Array): Promise<void>;
  compact(docId: string, snapshot: Uint8Array): Promise<void>;
  list(query?: string): Promise<DocSummary[]>;
  close?(): Promise<void>;
}
