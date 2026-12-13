import type * as Y from "yjs";

export function readTitle(ydoc: Y.Doc): string {
  const title = ydoc.getMap("meta").get("title");
  return typeof title === "string" ? title : "Untitled";
}
