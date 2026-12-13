import { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";

export type DocContext = { awareness: Awareness; owners: Map<number, object> };

const contexts = new WeakMap<Y.Doc, DocContext>();

export function contextFor(doc: Y.Doc): DocContext {
  const found = contexts.get(doc);
  if (found) return found;
  const awareness = new Awareness(doc);
  awareness.setLocalState(null);
  const created: DocContext = { awareness, owners: new Map() };
  contexts.set(doc, created);
  return created;
}
