import { getTitle } from "@agentspace/core";
import type * as Y from "yjs";

export function watchTitle(doc: Y.Doc, setTitle: (title: string) => void): void {
  setTitle(getTitle(doc));
  doc.getMap("meta").observe(() => setTitle(getTitle(doc)));
}
