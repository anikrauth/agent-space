import { getTitle } from "@agentspace/core";
import * as Y from "yjs";
import type { DocSummary } from "./types";

export function titleOf(snapshot: Uint8Array): string {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, snapshot);
  const title = getTitle(doc);
  doc.destroy();
  return title;
}

export function filterAndSort(items: DocSummary[], query?: string): DocSummary[] {
  const needle = query?.trim().toLowerCase();
  const matched = needle ? items.filter((d) => d.title.toLowerCase().includes(needle)) : items;
  return [...matched].sort((a, b) => b.updatedAt - a.updatedAt);
}
