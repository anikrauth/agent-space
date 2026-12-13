import type * as Y from "yjs";
import { META_KEY } from "./keys";

const DEFAULT_TITLE = "Untitled";

export function getTitle(ydoc: Y.Doc): string {
  const title = ydoc.getMap(META_KEY).get("title");
  return typeof title === "string" ? title : DEFAULT_TITLE;
}

export function setTitle(ydoc: Y.Doc, title: string): void {
  ydoc.getMap(META_KEY).set("title", title);
}
